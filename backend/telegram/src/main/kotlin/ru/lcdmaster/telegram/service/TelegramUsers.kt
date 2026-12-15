package ru.lcdmaster.telegram.service

import java.time.Clock
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.telegram.Metadata
import ru.lcdmaster.telegram.entity.TgUser
import ru.lcdmaster.telegram.entity.TgUserOrder
import ru.lcdmaster.telegram.repo.TgUserOrderRepository
import ru.lcdmaster.telegram.repo.TgUserRepository

/** Telegram users, their confirmed phones and the orders they opened by code. */
@Service
class TelegramUsers(
    private val users: TgUserRepository,
    private val opened: TgUserOrderRepository,
    private val clock: Clock,
) {
    /** The user wrote to the bot: remember the chat for later messages. */
    @Transactional
    fun seen(userId: Long, chatId: Long): TgUser {
        val user = user(userId)
        user.chatId = chatId
        return user
    }

    /** Phone from a contact Telegram confirmed as the user's own. */
    @Transactional
    fun linkPhone(userId: Long, chatId: Long, phone: String) {
        val user = seen(userId, chatId)
        user.phone = phone
        user.phoneVerifiedAt = clock.instant()
    }

    /** Orders by phone disappear from the list; orders opened by code stay. */
    @Transactional
    fun unlinkPhone(userId: Long) {
        val user = users.findByTelegramUserId(userId) ?: return
        user.phone = null
        user.phoneVerifiedAt = null
    }

    @Transactional(readOnly = true)
    fun phone(userId: Long): String? = users.findByTelegramUserId(userId)?.phone

    @Transactional(readOnly = true)
    fun openedCodes(userId: Long): List<String> {
        val user = users.findByTelegramUserId(userId) ?: return emptyList()
        return opened.findAllByUserIdOrderByOpenedAtDesc(user.id!!).map { it.trackingCode }
    }

    @Transactional
    fun rememberCode(userId: Long, code: String) {
        val user = user(userId)
        val known = opened.findByUserIdAndTrackingCode(user.id!!, code)
        if (known != null) {
            known.openedAt = clock.instant()
            return
        }
        opened.save(TgUserOrder(user, code, clock.instant()))
        val all = opened.findAllByUserIdOrderByOpenedAtDesc(user.id!!)
        if (all.size > Metadata.Limits.OPENED_CODES_MAX) opened.deleteAll(all.drop(Metadata.Limits.OPENED_CODES_MAX))
    }

    /** Chats of everyone subscribed to the order: by the confirmed phone or by the opened code, each once. */
    @Transactional(readOnly = true)
    fun subscriberChats(phone: String, code: String): Set<Long> {
        val chats = LinkedHashSet<Long>()
        for (user in users.findAllByPhone(phone)) {
            val chat = user.chatId
            if (chat != null) chats.add(chat)
        }
        for (link in opened.findAllByTrackingCode(code)) {
            val chat = link.user.chatId
            if (chat != null) chats.add(chat)
        }
        return chats
    }

    /** The user blocked the bot: stop writing until he writes again. */
    @Transactional
    fun forgetChat(chatId: Long) {
        for (user in users.findAllByChatId(chatId)) user.chatId = null
    }

    private fun user(userId: Long): TgUser =
        users.findByTelegramUserId(userId) ?: users.save(TgUser(userId, clock.instant()))
}
