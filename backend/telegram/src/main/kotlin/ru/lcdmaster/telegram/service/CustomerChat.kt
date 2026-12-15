package ru.lcdmaster.telegram.service

import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression
import org.springframework.stereotype.Service
import ru.lcdmaster.common.contract.CustomerOrders
import ru.lcdmaster.common.util.normalizeRussianPhone
import ru.lcdmaster.telegram.Metadata
import ru.lcdmaster.telegram.config.TelegramConfiguration
import tools.jackson.databind.JsonNode

/**
 * A private chat with the bot (specs/telegram-bot): /start with or without an order code, /start with an
 * employee's link code, "My orders", sharing and unlinking the phone, a hint for anything else.
 */
@Service
@ConditionalOnExpression(TelegramConfiguration.ENABLED)
class CustomerChat(
    private val bot: BotApi,
    private val users: TelegramUsers,
    private val orders: CustomerOrders,
    private val texts: BotTexts,
    private val staffLinks: StaffLinks,
) {
    private val startCode = Regex(Metadata.Start.CODE_PATTERN)
    private val linkCode = Regex(Metadata.Link.CODE_PATTERN)

    fun message(userId: Long, chatId: Long, message: JsonNode) {
        val contact = message.path("contact")
        if (contact.isObject) {
            contact(userId, chatId, contact)
            return
        }
        users.seen(userId, chatId)
        val text = message.path("text").asString("").trim()
        when {
            text == Metadata.Api.START_COMMAND || text.startsWith(Metadata.Api.START_COMMAND + " ") ->
                start(userId, chatId, text.removePrefix(Metadata.Api.START_COMMAND).trim())
            text == texts.get(Metadata.Buttons.ORDERS) -> orders(userId, chatId)
            text == texts.get(Metadata.Buttons.UNLINK_PHONE) -> unlink(userId, chatId)
            else -> reply(userId, chatId, texts.get(Metadata.Texts.HINT))
        }
    }

    /** A valid code subscribes the user and shows the card; anything else is the plain greeting. */
    private fun start(userId: Long, chatId: Long, code: String) {
        if (code.startsWith(Metadata.Link.START_PREFIX)) {
            linkStaff(userId, chatId, code.removePrefix(Metadata.Link.START_PREFIX))
            return
        }
        val card = if (startCode.matches(code)) orders.byCode(code) else null
        if (card == null) {
            reply(userId, chatId, texts.get(Metadata.Texts.WELCOME))
            return
        }
        users.rememberCode(userId, code)
        reply(userId, chatId, texts.card(card))
    }

    /** An employee opened the link from the admin: his Telegram now gets repair requests. */
    private fun linkStaff(userId: Long, chatId: Long, code: String) {
        val member = if (linkCode.matches(code)) staffLinks.link(code, userId, chatId) else null
        if (member == null) {
            reply(userId, chatId, texts.get(Metadata.Link.EXPIRED))
            return
        }
        reply(userId, chatId, texts.get(Metadata.Link.LINKED, member.name))
    }

    private fun orders(userId: Long, chatId: Long) {
        val found = orders.forCustomer(users.phone(userId), users.openedCodes(userId))
        if (found.isEmpty()) {
            reply(userId, chatId, texts.get(Metadata.Texts.ORDERS_NONE))
            return
        }
        val blocks = mutableListOf(texts.get(Metadata.Texts.ORDERS_TITLE))
        for (card in found) blocks.add(texts.card(card))
        reply(userId, chatId, blocks.joinToString("\n\n"))
    }

    private fun unlink(userId: Long, chatId: Long) {
        users.unlinkPhone(userId)
        reply(userId, chatId, texts.get(Metadata.Texts.PHONE_UNLINKED))
    }

    /** Only a contact whose user_id is the sender himself is Telegram's proof of the phone. */
    private fun contact(userId: Long, chatId: Long, contact: JsonNode) {
        users.seen(userId, chatId)
        val owner = contact.path("user_id")
        if (!owner.isIntegralNumber || owner.asLong() != userId) {
            reply(userId, chatId, texts.get(Metadata.Texts.PHONE_FOREIGN))
            return
        }
        val phone = normalizeRussianPhone(contact.path("phone_number").asString(""))
        if (phone == null) {
            reply(userId, chatId, texts.get(Metadata.Texts.PHONE_INVALID))
            return
        }
        users.linkPhone(userId, chatId, phone)
        reply(userId, chatId, texts.get(Metadata.Texts.PHONE_LINKED))
    }

    /** Every answer carries the keyboard: "My orders" and either "Share phone" or "Unlink phone". */
    private fun reply(userId: Long, chatId: Long, text: String) {
        bot.sendMessage(chatId, text, keyboard(users.phone(userId) != null))
    }

    private fun keyboard(linked: Boolean): Map<String, Any> {
        val orders = mapOf("text" to texts.get(Metadata.Buttons.ORDERS))
        val phone = if (linked) {
            mapOf("text" to texts.get(Metadata.Buttons.UNLINK_PHONE))
        } else {
            mapOf("text" to texts.get(Metadata.Buttons.SHARE_PHONE), "request_contact" to true)
        }
        return mapOf("keyboard" to listOf(listOf(orders, phone)), "resize_keyboard" to true, "is_persistent" to true)
    }
}
