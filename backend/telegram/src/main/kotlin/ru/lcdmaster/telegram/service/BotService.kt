package ru.lcdmaster.telegram.service

import org.springframework.beans.factory.annotation.Value
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression
import org.springframework.stereotype.Service
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.common.util.normalizeRussianPhone
import ru.lcdmaster.telegram.Metadata
import ru.lcdmaster.telegram.config.TelegramConfiguration
import tools.jackson.databind.JsonNode

/**
 * Answers messages from the bot's webhook: /start opens the mini app, a contact of the user's own
 * confirms his phone, anything else gets a hint with the shop phones.
 */
@Service
@ConditionalOnExpression(TelegramConfiguration.ENABLED)
class BotService(
    private val bot: BotApi,
    private val users: TelegramUsers,
    private val messages: Messages,
    @Value("\${lcd.site.public-url:}") private val publicUrl: String,
) {
    fun handle(update: JsonNode) {
        val message = update.path("message")
        val from = message.path("from").path("id")
        val chat = message.path("chat").path("id")
        if (!from.isIntegralNumber || !chat.isIntegralNumber) return
        val userId = from.asLong()
        val chatId = chat.asLong()
        val contact = message.path("contact")
        if (contact.isObject) {
            contact(userId, chatId, contact)
            return
        }
        users.seen(userId, chatId)
        val text = message.path("text").asString("")
        if (text.startsWith(Metadata.Api.START_COMMAND)) {
            bot.sendMessage(chatId, messages.get(Metadata.Texts.WELCOME), openButton())
            return
        }
        bot.sendMessage(chatId, messages.get(Metadata.Texts.HINT), openButton())
    }

    /** Only a contact whose user_id is the sender himself is Telegram's proof of the phone. */
    private fun contact(userId: Long, chatId: Long, contact: JsonNode) {
        val owner = contact.path("user_id")
        if (!owner.isIntegralNumber || owner.asLong() != userId) {
            users.seen(userId, chatId)
            bot.sendMessage(chatId, messages.get(Metadata.Texts.PHONE_FOREIGN))
            return
        }
        val phone = normalizeRussianPhone(contact.path("phone_number").asString(""))
        if (phone == null) {
            users.seen(userId, chatId)
            bot.sendMessage(chatId, messages.get(Metadata.Texts.PHONE_INVALID))
            return
        }
        users.linkPhone(userId, chatId, phone)
        bot.sendMessage(chatId, messages.get(Metadata.Texts.PHONE_LINKED), openButton())
    }

    /** "Open" under the message; without the site address there is nothing to open. */
    private fun openButton(): Map<String, Any>? {
        if (publicUrl.isBlank()) return null
        val button = mapOf("text" to messages.get(Metadata.Texts.OPEN_BUTTON), "web_app" to mapOf("url" to appUrl()))
        return mapOf("inline_keyboard" to listOf(listOf(button)))
    }

    fun appUrl(): String = publicUrl.trimEnd('/') + Metadata.Api.MINI_APP_PATH
}
