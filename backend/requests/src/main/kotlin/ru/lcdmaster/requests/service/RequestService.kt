package ru.lcdmaster.requests.service

import java.time.Clock
import java.time.Duration
import java.time.ZoneId
import org.springframework.context.ApplicationEventPublisher
import org.springframework.data.domain.PageRequest
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.contract.CatalogSnapshots
import ru.lcdmaster.common.contract.ServiceUsage
import ru.lcdmaster.common.error.conflict
import ru.lcdmaster.common.error.fieldError
import ru.lcdmaster.common.error.notFound
import ru.lcdmaster.common.error.tooManyRequests
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.common.util.SlidingWindowLimiter
import ru.lcdmaster.common.util.normalizeRussianPhone
import ru.lcdmaster.dto.RepairRequestCreated
import ru.lcdmaster.dto.RepairRequestStatusChanged
import ru.lcdmaster.requests.entity.RepairRequest
import ru.lcdmaster.requests.entity.RepairRequestItem
import ru.lcdmaster.requests.entity.RequestStatus
import ru.lcdmaster.requests.repo.RepairRequestItemRepository
import ru.lcdmaster.requests.repo.RepairRequestRepository
import ru.lcdmaster.requests.dto.RequestAccepted
import ru.lcdmaster.requests.dto.RequestForm
import ru.lcdmaster.requests.dto.RequestItemView
import ru.lcdmaster.requests.dto.RequestPage
import ru.lcdmaster.requests.dto.RequestView
import ru.lcdmaster.requests.Metadata
import ru.lcdmaster.common.Metadata as CommonMetadata
import java.util.UUID

@Service
class RequestService(
    private val requests: RepairRequestRepository,
    private val catalog: CatalogSnapshots,
    private val clock: Clock,
    private val messages: Messages,
    private val events: ApplicationEventPublisher,
) {
    private val limiter = SlidingWindowLimiter(
        Metadata.Limits.SUBMIT_PER_WINDOW,
        Duration.ofMinutes(Metadata.Limits.SUBMIT_WINDOW_MINUTES),
        clock,
    )

    /**
     * [limitKey] keys the rate limit: the client address. A saved request is announced to staff channels
     * (RepairRequestCreated) after the commit; a honeypot hit is not.
     */
    @Transactional
    fun submit(form: RequestForm, limitKey: String): RequestAccepted {
        // A bot filled the honeypot: answer as usual but save nothing.
        if (!form.website.isNullOrBlank()) return RequestAccepted(null, messages.get(Metadata.Errors.ACCEPTED))
        if (!limiter.tryAcquire(limitKey)) {
            tooManyRequests(Metadata.Errors.TOO_MANY, Metadata.Shop.PHONE)
        }
        val phone = normalizeRussianPhone(form.phone) ?: fieldError("phone", Metadata.Errors.PHONE_INVALID)
        val slug = form.modelSlug?.trim()?.ifEmpty { null }
        if (slug == null && form.serviceIds.isNotEmpty()) fieldError("modelSlug", Metadata.Errors.MODEL_REQUIRED)
        val snapshot = if (slug == null) null else catalog.snapshot(slug, form.serviceIds)
        val request = RepairRequest(
            phone = phone,
            customerName = form.name?.trim()?.ifEmpty { null },
            comment = form.comment?.trim()?.ifEmpty { null },
            modelId = snapshot?.modelId,
            modelName = snapshot?.modelName,
            createdAt = clock.instant(),
        )
        request.contactChannel = form.contactChannel
        if (snapshot != null) {
            for ((index, item) in snapshot.items.withIndex()) {
                val saved = RepairRequestItem(request, item.serviceId, item.serviceName, item.priceRub, index)
                saved.fromPrice = item.fromPrice
                request.items.add(saved)
            }
        }
        val saved = requests.save(request)
        events.publishEvent(RepairRequestCreated(saved.notice()))
        return RequestAccepted(saved.id, messages.get(Metadata.Errors.ACCEPTED))
    }

    @Transactional(readOnly = true)
    fun list(status: RequestStatus?, page: Int, size: Int = Metadata.Limits.PAGE_SIZE): RequestPage {
        val pageable = PageRequest.of(page.coerceAtLeast(0), size.coerceIn(1, Metadata.Limits.MAX_PAGE_SIZE))
        val found = when (status) {
            null -> requests.findAllByOrderByCreatedAtDesc(pageable)
            RequestStatus.WAITING -> requests.findAllByStatusOrderByVisitAtAsc(status, pageable)
            else -> requests.findAllByStatusOrderByCreatedAtDesc(status, pageable)
        }
        val ids = found.content.map { it.id!! }
        val withItems = if (ids.isEmpty()) emptyList() else requests.findAllWithItemsByIdInOrderByCreatedAtDesc(ids)
        val byId = withItems.associateBy { it.id }
        val ordered = found.content.mapNotNull { byId[it.id] }
        val zone = ZoneId.of(Metadata.Time.ZONE)
        val today = clock.instant().atZone(zone).toLocalDate()
        val dayStart = today.atStartOfDay(zone).toInstant()
        val dayEnd = today.plusDays(1).atStartOfDay(zone).toInstant()
        val visitsToday = requests.countByStatusAndVisitAtGreaterThanEqualAndVisitAtLessThan(
            RequestStatus.WAITING, dayStart, dayEnd,
        )
        return RequestPage(
            ordered.map { it.toView() }, found.number, found.totalPages, found.totalElements,
            requests.countByStatus(RequestStatus.NEW), visitsToday,
        )
    }

    /** The request with its items as the admin shows it. */
    fun view(request: RepairRequest) = request.toView()

    /** Requests in their order with their items loaded in one query. */
    fun views(found: List<RepairRequest>): List<RequestView> {
        if (found.isEmpty()) return emptyList()
        val withItems = requests.findAllWithItemsByIdInOrderByCreatedAtDesc(found.map { it.id!! })
        val byId = withItems.associateBy { it.id }
        return found.mapNotNull { byId[it.id]?.toView() }
    }

    private fun RepairRequest.toView() = RequestView(
        id = id!!,
        status = status,
        name = customerName,
        phone = phone,
        comment = comment,
        modelId = modelId,
        modelName = modelName,
        source = source,
        orderId = orderId,
        takenByName = takenByName,
        visitAt = visitAt,
        visitPointId = visitPointId,
        visitPointName = visitPointName,
        cancelReason = cancelReason,
        cancelComment = cancelComment,
        orderNumber = orderNumber,
        items = items.map { RequestItemView(it.serviceId, it.serviceName, it.priceRub, it.fromPrice) },
        totalRub = items.sumOf { it.priceRub ?: 0 },
        totalFrom = items.any { it.fromPrice },
        createdAt = createdAt.toString(),
        statusChangedAt = statusChangedAt.toString(),
        version = version,
        contactChannel = contactChannel,
        lastContactAt = lastContactAt,
        lastContactChannel = lastContactChannel,
        firstResponseAt = firstResponseAt,
        firstResponseByName = firstResponseByName,
    )
}

@Service
class RequestServiceUsage(private val items: RepairRequestItemRepository) : ServiceUsage {
    @Transactional(readOnly = true)
    override fun isServiceUsed(serviceId: UUID) = items.existsByServiceId(serviceId)
}
