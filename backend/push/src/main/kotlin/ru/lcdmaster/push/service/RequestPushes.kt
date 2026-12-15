package ru.lcdmaster.push.service

import java.util.UUID
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression
import org.springframework.scheduling.annotation.Async
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.event.TransactionalEventListener
import ru.lcdmaster.common.contract.StaffDirectory
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.dto.RepairRequestCreated
import ru.lcdmaster.dto.RequestNotice
import ru.lcdmaster.push.Metadata
import ru.lcdmaster.push.config.PushConfiguration
import ru.lcdmaster.push.dto.PushMessage
import ru.lcdmaster.push.repo.PushSubscriptionRepository

/**
 * New site requests as browser notifications to staff devices (specs/staff-web-push). One more channel
 * that hears about the request after the commit. Rights are asked from [StaffDirectory] on every send:
 * a disabled account or a removed role gets nothing at once, its devices stay for when the role is back.
 */
@Service
@ConditionalOnExpression(PushConfiguration.ENABLED)
class RequestPushes(
    private val subscriptions: PushSubscriptionRepository,
    private val staff: StaffDirectory,
    private val sender: PushSender,
    private val messages: Messages,
) {
    @Async(Metadata.Async.EXECUTOR)
    @TransactionalEventListener(fallbackExecution = true)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    fun created(event: RepairRequestCreated) {
        val message = message(event.request)
        val allowed = HashMap<UUID, Boolean>()
        for (subscription in subscriptions.findAllByOrderByCreatedAtAsc()) {
            val may = allowed.getOrPut(subscription.accountId) { mayGet(subscription.accountId) }
            if (may) sender.send(subscription, message)
        }
    }

    /** The model and the name only: a notification shows on a locked screen, so no phone and no comment. */
    fun message(notice: RequestNotice): PushMessage {
        val model = notice.modelName?.takeIf { it.isNotBlank() }
        val name = notice.name?.takeIf { it.isNotBlank() }
        val body = when {
            model != null && name != null -> messages.get(Metadata.Texts.NEW_BODY, model, name)
            model != null -> messages.get(Metadata.Texts.NEW_BODY_MODEL, model)
            name != null -> messages.get(Metadata.Texts.NEW_BODY_NAME, name)
            else -> messages.get(Metadata.Texts.NEW_BODY_EMPTY)
        }
        val title = messages.get(Metadata.Texts.NEW_TITLE)
        return PushMessage(title, body, Metadata.Push.REQUESTS_PATH, notice.id.toString())
    }

    private fun mayGet(accountId: UUID): Boolean {
        val member = staff.byId(accountId) ?: return false
        return StaffRole.SELLER in member.roles || StaffRole.ADMIN in member.roles
    }
}
