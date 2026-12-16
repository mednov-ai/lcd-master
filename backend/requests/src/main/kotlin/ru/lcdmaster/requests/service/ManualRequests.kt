package ru.lcdmaster.requests.service

import java.time.Clock
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.contract.CatalogSnapshots
import ru.lcdmaster.common.error.fieldError
import ru.lcdmaster.common.util.normalizeRussianPhone
import ru.lcdmaster.requests.Metadata
import ru.lcdmaster.requests.dto.ManualRequestForm
import ru.lcdmaster.requests.dto.RequestView
import ru.lcdmaster.requests.entity.RepairRequest
import ru.lcdmaster.requests.entity.RequestStatus
import ru.lcdmaster.requests.repo.RepairRequestRepository

/**
 * A request made by an employee for a customer who called, wrote or came in (specs/repair-requests).
 * The employee has already answered him, so the request starts in work, taken by its author, and is not
 * announced to staff channels: RepairRequestCreated is the event they listen to.
 */
@Service
class ManualRequests(
    private val requests: RepairRequestRepository,
    private val catalog: CatalogSnapshots,
    private val actions: RequestActions,
    private val responses: RequestResponses,
    private val history: RequestHistory,
    private val views: RequestService,
    private val clock: Clock,
) {
    @Transactional
    fun create(form: ManualRequestForm, username: String): RequestView {
        val phone = normalizeRussianPhone(form.phone) ?: fieldError("phone", Metadata.Errors.PHONE_INVALID)
        val typed = form.modelName?.trim()?.ifEmpty { null }
        if (form.modelId != null && typed != null) fieldError("modelName", Metadata.Errors.MODEL_BOTH)
        var modelName = typed
        if (form.modelId != null) modelName = catalog.snapshotById(form.modelId, emptyList()).modelName
        val now = clock.instant()
        val request = RepairRequest(
            phone = phone,
            customerName = form.name?.trim()?.ifEmpty { null },
            comment = form.comment?.trim()?.ifEmpty { null },
            modelId = form.modelId,
            modelName = modelName,
            createdAt = now,
        )
        request.source = form.source!!.source
        request.status = RequestStatus.IN_PROGRESS
        request.contactChannel = form.contactChannel
        val author = actions.author(username)
        responses.taken(request, author)
        responses.mark(request, author, null, now)
        val saved = requests.saveAndFlush(request)
        history.created(saved, author.name)
        return views.view(saved)
    }
}
