package ru.lcdmaster.requests.service

import java.time.Clock
import java.util.UUID
import org.springframework.context.ApplicationEventPublisher
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.contract.RepairRequests
import ru.lcdmaster.common.error.conflict
import ru.lcdmaster.common.error.fieldError
import ru.lcdmaster.dto.RepairRequestStatusChanged
import ru.lcdmaster.dto.RequestDraft
import ru.lcdmaster.dto.SnapshotItem
import ru.lcdmaster.requests.Metadata
import ru.lcdmaster.requests.entity.RepairRequest
import ru.lcdmaster.requests.entity.RequestEventVia
import ru.lcdmaster.requests.entity.RequestStatus
import ru.lcdmaster.requests.repo.RepairRequestRepository

/** Orders made from requests (specs/repair-orders, "Order from a request"). */
@Service
class RequestOrders(
    private val requests: RepairRequestRepository,
    private val clock: Clock,
    private val events: ApplicationEventPublisher,
    private val history: RequestHistory,
    private val responses: RequestResponses,
) : RepairRequests {
    @Transactional(readOnly = true)
    override fun draft(requestId: UUID): RequestDraft {
        val request = free(requestId)
        val items = mutableListOf<SnapshotItem>()
        for (item in request.items) {
            val serviceId = item.serviceId ?: continue
            items.add(SnapshotItem(serviceId, item.serviceName, item.priceRub, item.fromPrice))
        }
        return RequestDraft(
            request.id!!, request.phone, request.customerName, request.modelId, request.comment, items,
            request.contactChannel,
        )
    }

    @Transactional
    override fun linkOrder(requestId: UUID, orderId: UUID, orderNumber: String, staffId: UUID?, staffName: String) {
        val request = free(requestId)
        request.orderId = orderId
        request.orderNumber = orderNumber
        request.status = RequestStatus.DONE
        request.statusChangedAt = clock.instant()
        responses.mark(request, Author(staffId, staffName), null, request.statusChangedAt)
        requests.saveAndFlush(request)
        history.status(request, staffName, RequestEventVia.ADMIN, Metadata.Events.ORDER, orderNumber)
        events.publishEvent(RepairRequestStatusChanged(request.notice()))
    }

    /** NEW -> IN_PROGRESS from a staff channel; the version check stops a second taker (specs/telegram-bot). */
    @Transactional
    override fun take(requestId: UUID, staffId: UUID, staffName: String): Boolean {
        val request = requests.findById(requestId).orElse(null) ?: return false
        if (request.status != RequestStatus.NEW) return false
        val author = Author(staffId, staffName)
        responses.taken(request, author)
        request.status = RequestStatus.IN_PROGRESS
        request.statusChangedAt = clock.instant()
        responses.mark(request, author, null, request.statusChangedAt)
        requests.saveAndFlush(request)
        history.status(request, staffName, RequestEventVia.TELEGRAM, Metadata.Events.TAKE_TELEGRAM)
        events.publishEvent(RepairRequestStatusChanged(request.notice()))
        return true
    }

    @Transactional(readOnly = true)
    override fun takenBy(requestId: UUID): String? = requests.findById(requestId).orElse(null)?.takenByName

    private fun free(requestId: UUID): RepairRequest {
        val request = requests.findById(requestId).orElse(null) ?: fieldError("requestId", Metadata.Errors.NOT_FOUND)
        if (request.orderId != null) conflict(Metadata.Errors.ORDER_EXISTS)
        if (!request.status.open) fieldError("requestId", Metadata.Errors.CLOSED)
        return request
    }
}
