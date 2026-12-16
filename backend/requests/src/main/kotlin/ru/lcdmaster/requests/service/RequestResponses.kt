package ru.lcdmaster.requests.service

import java.time.Instant
import java.util.UUID
import org.springframework.stereotype.Component
import ru.lcdmaster.dto.ContactChannel
import ru.lcdmaster.requests.Metadata
import ru.lcdmaster.requests.entity.RepairRequest

/** An employee as a request remembers him: the account, if it is known, and the name at that moment. */
data class Author(val id: UUID?, val name: String)

/**
 * The first answer to a request (specs/response-speed): a contact button, a take, a visit, a refusal or an order.
 * It is written once, so a later contact never makes the response time look better or worse.
 */
@Component
class RequestResponses {
    fun mark(request: RepairRequest, author: Author, channel: ContactChannel?, at: Instant) {
        if (request.firstResponseAt != null) return
        request.firstResponseAt = at
        request.firstResponseById = author.id
        request.firstResponseByName = author.name.take(Metadata.Limits.STAFF_NAME_MAX)
        request.firstResponseChannel = channel
    }

    /** A visit or a refusal without a take: the author leads the request from now and has answered it. */
    fun answered(request: RepairRequest, author: Author) {
        if (request.takenByName == null) taken(request, author)
        mark(request, author, null, request.statusChangedAt)
    }

    /** The request is now led by [author]. */
    fun taken(request: RepairRequest, author: Author) {
        request.takenById = author.id
        request.takenByName = author.name.take(Metadata.Limits.STAFF_NAME_MAX)
    }
}
