package ru.lcdmaster.telegram.service

import java.util.UUID
import org.slf4j.LoggerFactory
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression
import org.springframework.dao.OptimisticLockingFailureException
import org.springframework.stereotype.Service
import ru.lcdmaster.telegram.Metadata
import ru.lcdmaster.telegram.config.TelegramConfiguration
import tools.jackson.databind.JsonNode

/**
 * Sorts updates from the webhook: private messages go to [CustomerChat], "Take" is accepted only in a private
 * chat from a linked employee, and groups get no answer at all.
 */
@Service
@ConditionalOnExpression(TelegramConfiguration.ENABLED)
class BotService(
    private val bot: BotApi,
    private val customers: CustomerChat,
    private val staff: StaffRequests,
    private val texts: BotTexts,
) {
    private val log = LoggerFactory.getLogger(javaClass)
    private val uuid = Regex(Metadata.Staff.UUID_PATTERN)

    fun handle(update: JsonNode) {
        val callback = update.path("callback_query")
        if (callback.isObject) {
            callback(callback)
            return
        }
        val message = update.path("message")
        val from = message.path("from").path("id")
        val chat = message.path("chat")
        val chatId = chat.path("id")
        if (!from.isIntegralNumber || !chatId.isIntegralNumber) return
        if (!private(chat)) return
        customers.message(from.asLong(), chatId.asLong(), message)
    }

    private fun callback(callback: JsonNode) {
        val id = callback.path("id").asString("")
        if (id.isEmpty()) return
        val from = callback.path("from").path("id")
        val requestId = requestId(callback.path("data").asString(""))
        val valid = from.isIntegralNumber && private(callback.path("message").path("chat"))
        if (!valid || requestId == null) {
            bot.answerCallbackQuery(id, "")
            return
        }
        bot.answerCallbackQuery(id, take(requestId, from.asLong()))
    }

    /** The answer the presser sees: the request is his, who was first, or that he has no rights. */
    private fun take(requestId: UUID, telegramUserId: Long): String {
        val result = tryTake(requestId, telegramUserId)
        if (result == TakeResult.TAKEN) return texts.get(Metadata.Staff.TAKEN_BY_YOU)
        if (result == TakeResult.NO_RIGHTS) return texts.get(Metadata.Staff.NO_RIGHTS)
        val by = staff.takenBy(requestId)
        return if (by == null) texts.get(Metadata.Staff.TAKEN) else texts.get(Metadata.Staff.TAKEN_BY, by)
    }

    /** Two presses at once: the second fails on the request version and loses. */
    private fun tryTake(requestId: UUID, telegramUserId: Long): TakeResult {
        var result = TakeResult.LATE
        try {
            result = staff.take(requestId, telegramUserId)
        } catch (e: OptimisticLockingFailureException) {
            log.info("Request taken concurrently: {}", e.javaClass.simpleName)
        }
        return result
    }

    private fun private(chat: JsonNode) =
        chat.path("type").asString(Metadata.Api.PRIVATE_CHAT) == Metadata.Api.PRIVATE_CHAT

    private fun requestId(data: String): UUID? {
        val id = data.removePrefix(Metadata.Staff.TAKE_PREFIX)
        if (!data.startsWith(Metadata.Staff.TAKE_PREFIX) || !uuid.matches(id)) return null
        return UUID.fromString(id)
    }
}
