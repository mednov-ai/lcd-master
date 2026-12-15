package ru.lcdmaster.telegram.service

import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression
import org.springframework.scheduling.annotation.Async
import org.springframework.stereotype.Service
import org.springframework.transaction.event.TransactionalEventListener
import ru.lcdmaster.dto.OrderStatusChanged
import ru.lcdmaster.telegram.Metadata
import ru.lcdmaster.telegram.config.TelegramConfiguration

/**
 * Tells subscribers of an order about its new status (specs/telegram-bot) after the change is committed.
 * A failed send is only logged by its kind: the status is on the tracking page anyway.
 */
@Service
@ConditionalOnExpression(TelegramConfiguration.ENABLED)
class OrderNotifier(private val bot: BotApi, private val users: TelegramUsers, private val texts: BotTexts) {
    @Async(Metadata.Async.EXECUTOR)
    @TransactionalEventListener(fallbackExecution = true)
    fun changed(event: OrderStatusChanged) {
        val text = texts.notice(event) ?: return
        for (chat in users.subscriberChats(event.customerPhone, event.card.code)) {
            val sent = bot.sendMessage(chat, text)
            if (sent.blocked) users.forgetChat(chat)
        }
    }
}
