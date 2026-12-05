package ru.lcdmaster.requests.service

import java.time.Clock
import java.time.Duration
import org.springframework.data.domain.PageRequest
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.contract.CatalogSnapshots
import ru.lcdmaster.common.contract.ServiceUsage
import ru.lcdmaster.common.error.Codes
import ru.lcdmaster.common.error.conflict
import ru.lcdmaster.common.error.fieldError
import ru.lcdmaster.common.error.notFound
import ru.lcdmaster.common.error.tooManyRequests
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.common.util.SlidingWindowLimiter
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

const val SHOP_PHONE = "+7 (963) 656-43-12"

/** Message codes of the requests module (texts in messages.properties). */
object RequestCodes {
    const val ACCEPTED = "request.accepted"
    const val TOO_MANY = "request.too-many"
    const val CONSENT_REQUIRED = "request.consent.required"
    const val PHONE_INVALID = "request.phone.invalid"
    const val MODEL_REQUIRED = "request.model.required"
    const val NOT_FOUND = "request.not-found"
}

@Service
class RequestService(
    private val requests: RepairRequestRepository,
    private val catalog: CatalogSnapshots,
    private val clock: Clock,
    private val messages: Messages,
) {
    private val limiter = SlidingWindowLimiter(5, Duration.ofMinutes(10), clock)

    @Transactional
    fun submit(form: RequestForm, address: String): RequestAccepted {
        // A bot filled the honeypot: answer as usual but save nothing.
        if (!form.website.isNullOrBlank()) return RequestAccepted(null, messages.get(RequestCodes.ACCEPTED))
        if (!limiter.tryAcquire(address))
            tooManyRequests(RequestCodes.TOO_MANY, SHOP_PHONE)
        if (!form.consent) fieldError("consent", RequestCodes.CONSENT_REQUIRED)
        val phone = normalizeRussianPhone(form.phone) ?: fieldError("phone", RequestCodes.PHONE_INVALID)
        val slug = form.modelSlug?.trim()?.ifEmpty { null }
        if (slug == null && form.serviceIds.isNotEmpty()) fieldError("modelSlug", RequestCodes.MODEL_REQUIRED)
        val snapshot = slug?.let { catalog.snapshot(it, form.serviceIds) }
        val request = RepairRequest(
            phone = phone,
            customerName = form.name?.trim()?.ifEmpty { null },
            comment = form.comment?.trim()?.ifEmpty { null },
            modelId = snapshot?.modelId,
            modelName = snapshot?.modelName,
            createdAt = clock.instant(),
        )
        snapshot?.items?.forEachIndexed { i, item ->
            request.items.add(RepairRequestItem(request, item.serviceId, item.serviceName, item.priceRub, i))
        }
        return RequestAccepted(requests.save(request).id, messages.get(RequestCodes.ACCEPTED))
    }

    @Transactional(readOnly = true)
    fun list(status: RequestStatus?, page: Int, size: Int = 20): RequestPage {
        val pageable = PageRequest.of(page.coerceAtLeast(0), size.coerceIn(1, 100))
        val found = if (status == null) requests.findAllByOrderByCreatedAtDesc(pageable)
        else requests.findAllByStatusOrderByCreatedAtDesc(status, pageable)
        val ids = found.content.map { it.id!! }
        val withItems = if (ids.isEmpty()) emptyList() else requests.findAllWithItemsByIdInOrderByCreatedAtDesc(ids)
        return RequestPage(
            withItems.map { it.view() }, found.number, found.totalPages, found.totalElements,
            requests.countByStatus(RequestStatus.NEW),
        )
    }

    @Transactional
    fun changeStatus(id: Long, status: RequestStatus, version: Long?): RequestView {
        val request = requests.findById(id).orElse(null) ?: notFound(RequestCodes.NOT_FOUND)
        if (version != null && version != request.version)
            conflict(Codes.STALE)
        if (request.status != status) {
            request.status = status
            request.statusChangedAt = clock.instant()
        }
        requests.saveAndFlush(request)
        return request.view()
    }

    private fun RepairRequest.view() = RequestView(
        id = id!!,
        status = status,
        name = customerName,
        phone = phone,
        comment = comment,
        modelName = modelName,
        items = items.map { RequestItemView(it.serviceName, it.priceRub) },
        totalRub = items.sumOf { it.priceRub ?: 0 },
        createdAt = createdAt.toString(),
        statusChangedAt = statusChangedAt.toString(),
        version = version,
    )
}

@Service
class RequestServiceUsage(private val items: RepairRequestItemRepository) : ServiceUsage {
    @Transactional(readOnly = true)
    override fun isServiceUsed(serviceId: Long) = items.existsByServiceId(serviceId)
}
