package ru.lcdmaster.requests.service

import java.time.Clock
import java.time.Duration
import java.time.ZoneId
import java.util.UUID
import org.springframework.context.ApplicationEventPublisher
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.contract.ServicePoints
import ru.lcdmaster.common.contract.StaffDirectory
import ru.lcdmaster.common.error.conflict
import ru.lcdmaster.common.error.fieldError
import ru.lcdmaster.common.error.notFound
import ru.lcdmaster.dto.RepairRequestStatusChanged
import ru.lcdmaster.requests.Metadata
import ru.lcdmaster.requests.dto.CancelForm
import ru.lcdmaster.requests.dto.RequestEventView
import ru.lcdmaster.requests.dto.VisitForm
import ru.lcdmaster.requests.entity.CancelReason
import ru.lcdmaster.requests.entity.RepairRequest
import ru.lcdmaster.requests.entity.RequestEventVia
import ru.lcdmaster.requests.entity.RequestStatus
import ru.lcdmaster.requests.repo.RepairRequestRepository
import ru.lcdmaster.common.Metadata as CommonMetadata

/**
 * What staff do with a request after the call (specs/repair-requests): take it, agree on a visit, refuse it
 * with a reason, reopen it, write notes. Every step checks the transition and the version, goes into the
 * history in the account name and is announced to staff channels after the commit.
 */
@Service
class RequestActions(
    private val requests: RepairRequestRepository,
    private val history: RequestHistory,
    private val staff: StaffDirectory,
    private val points: ServicePoints,
    private val clock: Clock,
    private val events: ApplicationEventPublisher,
) {
    @Transactional
    fun take(id: UUID, version: Long, username: String): RepairRequest {
        val request = found(id, version)
        if (request.status != RequestStatus.NEW) conflict(Metadata.Errors.TRANSITION)
        move(request, RequestStatus.IN_PROGRESS)
        val author = author(username)
        request.takenByName = author.take(Metadata.Limits.STAFF_NAME_MAX)
        history.status(request, author, RequestEventVia.ADMIN, Metadata.Events.TAKE)
        return announce(request)
    }

    @Transactional
    fun visit(id: UUID, form: VisitForm, username: String): RepairRequest {
        val request = found(id, form.version!!)
        val visitAt = form.visitAt!!
        val zone = ZoneId.of(Metadata.Time.ZONE)
        val now = clock.instant()
        if (visitAt.isBefore(now.atZone(zone).toLocalDate().atStartOfDay(zone).toInstant())) {
            fieldError("visitAt", Metadata.Errors.VISIT_PAST)
        }
        if (visitAt.isAfter(now.plus(Duration.ofDays(Metadata.Limits.VISIT_DAYS_MAX)))) {
            fieldError("visitAt", Metadata.Errors.VISIT_FAR, Metadata.Limits.VISIT_DAYS_MAX)
        }
        val pointName = points.name(form.pointId!!) ?: fieldError("pointId", Metadata.Errors.POINT_NOT_FOUND)
        move(request, RequestStatus.WAITING)
        val author = author(username)
        if (request.takenByName == null) request.takenByName = author.take(Metadata.Limits.STAFF_NAME_MAX)
        request.visitAt = visitAt
        request.visitPointId = form.pointId
        request.visitPointName = pointName
        val time = history.visitTime(request)
        history.status(request, author, RequestEventVia.ADMIN, Metadata.Events.VISIT, time, pointName)
        return announce(request)
    }

    @Transactional
    fun cancel(id: UUID, form: CancelForm, username: String): RepairRequest {
        val request = found(id, form.version!!)
        val reason = form.reason!!
        val comment = form.comment?.trim()?.ifEmpty { null }
        if (reason == CancelReason.OTHER && comment == null) fieldError("comment", Metadata.Errors.COMMENT_REQUIRED)
        move(request, RequestStatus.CANCELLED)
        val author = author(username)
        if (request.takenByName == null) request.takenByName = author.take(Metadata.Limits.STAFF_NAME_MAX)
        request.cancelReason = reason
        request.cancelComment = comment
        request.visitAt = null
        request.visitPointId = null
        request.visitPointName = null
        val reasonText = history.reason(reason)
        if (comment == null) {
            history.status(request, author, RequestEventVia.ADMIN, Metadata.Events.CANCEL, reasonText)
        } else {
            history.status(request, author, RequestEventVia.ADMIN, Metadata.Events.CANCEL_COMMENT, reasonText, comment)
        }
        return announce(request)
    }

    @Transactional
    fun reopen(id: UUID, version: Long, username: String): RepairRequest {
        val request = found(id, version)
        if (request.status != RequestStatus.CANCELLED) conflict(Metadata.Errors.TRANSITION)
        move(request, RequestStatus.IN_PROGRESS)
        request.cancelReason = null
        request.cancelComment = null
        history.status(request, author(username), RequestEventVia.ADMIN, Metadata.Events.REOPEN)
        return announce(request)
    }

    @Transactional
    fun note(id: UUID, text: String, username: String): List<RequestEventView> {
        if (!requests.existsById(id)) notFound(Metadata.Errors.NOT_FOUND)
        history.note(id, text.trim(), author(username))
        return history.list(id)
    }

    @Transactional(readOnly = true)
    fun history(id: UUID): List<RequestEventView> {
        if (!requests.existsById(id)) notFound(Metadata.Errors.NOT_FOUND)
        return history.list(id)
    }

    private fun found(id: UUID, version: Long): RepairRequest {
        val request = requests.findById(id).orElse(null) ?: notFound(Metadata.Errors.NOT_FOUND)
        if (version != request.version) conflict(CommonMetadata.Errors.STALE)
        return request
    }

    private fun move(request: RepairRequest, to: RequestStatus) {
        if (to !in request.status.next()) conflict(Metadata.Errors.TRANSITION)
        request.status = to
        request.statusChangedAt = clock.instant()
    }

    private fun announce(request: RepairRequest): RepairRequest {
        val saved = requests.saveAndFlush(request)
        events.publishEvent(RepairRequestStatusChanged(saved.notice()))
        return saved
    }

    private fun author(username: String): String = staff.byUsername(username)?.name ?: username
}
