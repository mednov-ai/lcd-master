package ru.lcdmaster.requests.service

import java.time.Clock
import java.util.UUID
import org.springframework.dao.OptimisticLockingFailureException
import org.springframework.stereotype.Service
import org.springframework.transaction.PlatformTransactionManager
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.support.TransactionTemplate
import ru.lcdmaster.common.error.conflict
import ru.lcdmaster.common.error.notFound
import ru.lcdmaster.dto.ContactChannel
import ru.lcdmaster.requests.Metadata
import ru.lcdmaster.requests.dto.RequestView
import ru.lcdmaster.requests.entity.RepairRequest
import ru.lcdmaster.requests.entity.RequestStatus
import ru.lcdmaster.requests.repo.RepairRequestRepository
import ru.lcdmaster.common.Metadata as CommonMetadata

/**
 * Contact with the customer of a request (specs/client-contact). A press of a contact button on a new request
 * takes it for the employee; on a request someone already leads it is only written into the history.
 */
@Service
class RequestContacts(
    private val requests: RepairRequestRepository,
    private val actions: RequestActions,
    private val responses: RequestResponses,
    private val history: RequestHistory,
    private val clock: Clock,
    private val views: RequestService,
    transactions: PlatformTransactionManager,
) {
    private val transaction = TransactionTemplate(transactions)

    /**
     * The page may be older than the request, so its version is not asked for.
     * Two employees pressed at once: the first takes the request, the second loses the race on the version.
     * His contact is still written, in a second try that only sees a taken request.
     */
    fun contact(id: UUID, channel: ContactChannel, username: String): RequestView {
        try {
            return transaction.execute { once(id, channel, username) }!!
        } catch (_: OptimisticLockingFailureException) {
            return transaction.execute { once(id, channel, username) }!!
        }
    }

    @Transactional
    fun channel(id: UUID, channel: ContactChannel?, version: Long): RequestView {
        val request = found(id)
        if (request.version != version) conflict(CommonMetadata.Errors.STALE)
        request.contactChannel = channel
        return views.view(requests.saveAndFlush(request))
    }

    /** The version of the request row, not of the page, decides the race: a new request goes to the first press. */
    private fun once(id: UUID, channel: ContactChannel, username: String): RequestView {
        val request = found(id)
        val author = actions.author(username)
        val takes = request.status == RequestStatus.NEW
        if (takes) actions.takeFor(request, author, channel)
        val now = clock.instant()
        request.lastContactAt = now
        request.lastContactChannel = channel
        responses.mark(request, author, channel, now)
        history.contact(request, author.name, channel)
        if (takes) return views.view(actions.announce(request))
        return views.view(requests.saveAndFlush(request))
    }

    private fun found(id: UUID): RepairRequest =
        requests.findById(id).orElse(null) ?: notFound(Metadata.Errors.NOT_FOUND)
}
