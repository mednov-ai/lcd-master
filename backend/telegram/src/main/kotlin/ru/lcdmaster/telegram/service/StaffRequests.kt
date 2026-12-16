package ru.lcdmaster.telegram.service

import java.time.Clock
import java.util.UUID
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression
import org.springframework.scheduling.annotation.Async
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.event.TransactionalEventListener
import ru.lcdmaster.common.contract.RepairRequests
import ru.lcdmaster.dto.RepairRequestCreated
import ru.lcdmaster.dto.RepairRequestStatusChanged
import ru.lcdmaster.dto.RequestNotice
import ru.lcdmaster.telegram.Metadata
import ru.lcdmaster.telegram.config.TelegramConfiguration
import ru.lcdmaster.telegram.entity.TgStaffPost
import ru.lcdmaster.telegram.repo.TgStaffPostRepository

/**
 * Repair requests in the private chats of linked employees (specs/telegram-bot). The request lives in the
 * database and the admin; Telegram is one more channel that hears about it after the commit and keeps every
 * copy of its message current. Who may get and take a request is asked from [StaffLinks] every time.
 */
@Service
@ConditionalOnExpression(TelegramConfiguration.ENABLED)
class StaffRequests(
    private val bot: BotApi,
    private val texts: BotTexts,
    private val posts: TgStaffPostRepository,
    private val links: StaffLinks,
    private val requests: RepairRequests,
    private val clock: Clock,
) {
    @Async(Metadata.Async.EXECUTOR)
    @TransactionalEventListener(fallbackExecution = true)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    fun created(event: RepairRequestCreated) {
        val notice = event.request
        val text = texts.request(notice)
        for (to in links.recipients()) {
            val sent = bot.sendMessage(to.chatId, text, buttons(notice))
            if (sent.blocked) links.forgetChat(to.chatId)
            val messageId = sent.messageId ?: continue
            posts.save(TgStaffPost(notice.id, to.accountId, to.chatId, messageId, clock.instant()))
        }
    }

    /** Taken or changed in the admin: every copy shows the status and the taker, "Take" only while new. */
    @Async(Metadata.Async.EXECUTOR)
    @TransactionalEventListener(fallbackExecution = true)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    fun changed(event: RepairRequestStatusChanged) {
        val notice = event.request
        val text = texts.request(notice)
        for (post in posts.findAllByRequestId(notice.id)) {
            val edited = bot.editMessageText(post.chatId, post.messageId, text, buttons(notice))
            if (edited.blocked) links.forgetChat(post.chatId)
        }
    }

    /**
     * "Take" pressed by [telegramUserId]: only a linked, enabled seller or administrator takes the request,
     * in his account name. A concurrent take fails on the request version and rolls back.
     */
    @Transactional
    fun take(requestId: UUID, telegramUserId: Long): TakeResult {
        val member = links.employee(telegramUserId) ?: return TakeResult.NO_RIGHTS
        return if (requests.take(requestId, member.id, member.name)) TakeResult.TAKEN else TakeResult.LATE
    }

    fun takenBy(requestId: UUID): String? = requests.takenBy(requestId)

    private fun buttons(notice: RequestNotice): Map<String, Any> {
        val row = mutableListOf<Map<String, String>>()
        if (notice.status == BotTexts.NEW) {
            row.add(
                mapOf(
                    "text" to texts.get(Metadata.Buttons.TAKE),
                    "callback_data" to Metadata.Staff.TAKE_PREFIX + notice.id,
                ),
            )
        }
        val admin = texts.adminUrl()
        if (admin != null) row.add(mapOf("text" to texts.get(Metadata.Buttons.OPEN_ADMIN), "url" to admin))
        return mapOf("inline_keyboard" to listOf(row))
    }
}

/** What a press of "Take" did. */
enum class TakeResult { TAKEN, LATE, NO_RIGHTS }
