package ru.lcdmaster.requests.service

import java.time.Clock
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.UUID
import org.springframework.stereotype.Component
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.dto.ContactChannel
import ru.lcdmaster.requests.Metadata
import ru.lcdmaster.requests.dto.RequestEventView
import ru.lcdmaster.requests.entity.CancelReason
import ru.lcdmaster.requests.entity.RepairRequest
import ru.lcdmaster.requests.entity.RequestEvent
import ru.lcdmaster.requests.entity.RequestEventKind
import ru.lcdmaster.requests.entity.RequestEventVia
import ru.lcdmaster.requests.repo.RequestEventRepository

/**
 * History of a request (specs/repair-requests): notes and status changes with the author and the time.
 * The text of a status record is built once, when it is written, so later wording changes keep old records.
 */
@Component
class RequestHistory(
    private val events: RequestEventRepository,
    private val messages: Messages,
    private val clock: Clock,
) {
    private val time = DateTimeFormatter.ofPattern(Metadata.Events.TIME_FORMAT)
        .withZone(ZoneId.of(Metadata.Time.ZONE))

    fun note(requestId: UUID, text: String, author: String) {
        save(RequestEvent(requestId, RequestEventKind.NOTE, text, author, RequestEventVia.ADMIN, clock.instant()))
    }

    /** The request has just got its new status; [code] and [args] are the text of the record. */
    fun status(request: RepairRequest, author: String, via: RequestEventVia, code: String, vararg args: Any) {
        val text = messages.get(code, *args).take(Metadata.Limits.EVENT_TEXT_MAX)
        val event = RequestEvent(request.id!!, RequestEventKind.STATUS, text, author, via, clock.instant())
        event.status = request.status
        save(event)
    }

    /** A press of a contact button: who and which way. */
    fun contact(request: RepairRequest, author: String, channel: ContactChannel) {
        val text = messages.get(Metadata.Events.CONTACT_PREFIX + channel.name)
        val via = RequestEventVia.ADMIN
        val event = RequestEvent(request.id!!, RequestEventKind.CONTACT, text, author, via, clock.instant())
        event.channel = channel
        save(event)
    }

    /** A request made by an employee for a call, a message or a visit. */
    fun created(request: RepairRequest, author: String) {
        val text = messages.get(Metadata.Events.CREATED_PREFIX + request.source.name)
        val via = RequestEventVia.ADMIN
        val event = RequestEvent(request.id!!, RequestEventKind.CREATED, text, author, via, clock.instant())
        event.status = request.status
        save(event)
    }

    /** "12.12 15:00" in Moscow. */
    fun visitTime(request: RepairRequest): String = time.format(request.visitAt!!)

    fun reason(reason: CancelReason): String = messages.get(Metadata.Events.REASON_PREFIX + reason.name)

    fun list(requestId: UUID): List<RequestEventView> = events.findAllByRequestIdOrderByCreatedAtDesc(requestId).map {
        RequestEventView(it.id!!, it.kind, it.status, it.text, it.authorName, it.via, it.createdAt, it.channel)
    }

    private fun save(event: RequestEvent) {
        event.authorName = event.authorName.take(Metadata.Limits.STAFF_NAME_MAX)
        events.save(event)
    }
}
