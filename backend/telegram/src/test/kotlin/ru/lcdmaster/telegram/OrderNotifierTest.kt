package ru.lcdmaster.telegram

import io.mockk.every
import io.mockk.mockk
import io.mockk.verify
import org.junit.jupiter.api.Test
import ru.lcdmaster.dto.OrderStatusChanged
import ru.lcdmaster.telegram.service.BotApi
import ru.lcdmaster.telegram.service.BotResult
import ru.lcdmaster.telegram.service.BotTexts
import ru.lcdmaster.telegram.service.OrderNotifier
import ru.lcdmaster.telegram.service.TelegramUsers

class OrderNotifierTest {
    private val bot = mockk<BotApi>()
    private val users = mockk<TelegramUsers>(relaxed = true)
    private val notifier = OrderNotifier(bot, users, BotTexts(fakeMessages(), ""))

    private fun event(status: String) =
        OrderStatusChanged(card(status), "+79161234567", 7500, false, "Sovkhoznaya 18", null)

    @Test
    fun `a ready order is sent to every subscriber, a blocked chat is forgotten`() {
        every { users.subscriberChats("+79161234567", CODE) } returns setOf(50L, 60L)
        every { bot.sendMessage(50, any()) } returns sent()
        every { bot.sendMessage(60, any()) } returns BotResult(false, 403, null)
        notifier.changed(event("READY"))
        verify { bot.sendMessage(50, "telegram.notify.ready[Z-FOX-07, Nokia 3310, Sovkhoznaya 18]") }
        verify { users.forgetChat(60) }
        verify(exactly = 0) { users.forgetChat(50) }
    }

    @Test
    fun `an intermediate status sends nothing`() {
        notifier.changed(event("DIAGNOSTICS"))
        verify(exactly = 0) { users.subscriberChats(any(), any()) }
    }

    @Test
    fun `a failed send is not an error for anyone`() {
        every { users.subscriberChats(any(), any()) } returns setOf(50L)
        every { bot.sendMessage(50, any()) } returns BotResult(false, 0, null)
        notifier.changed(event("ACCEPTED"))
        verify(exactly = 0) { users.forgetChat(any()) }
    }
}
