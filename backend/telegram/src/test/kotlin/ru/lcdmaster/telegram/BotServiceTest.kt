package ru.lcdmaster.telegram

import io.mockk.every
import io.mockk.mockk
import io.mockk.verify
import java.util.UUID
import org.junit.jupiter.api.Test
import org.springframework.orm.ObjectOptimisticLockingFailureException
import ru.lcdmaster.telegram.service.BotApi
import ru.lcdmaster.telegram.service.BotService
import ru.lcdmaster.telegram.service.BotTexts
import ru.lcdmaster.telegram.service.CustomerChat
import ru.lcdmaster.telegram.service.StaffRequests
import ru.lcdmaster.telegram.service.TakeResult
import tools.jackson.databind.json.JsonMapper

class BotServiceTest {
    private val json = JsonMapper.builder().build()
    private val bot = mockk<BotApi>(relaxed = true)
    private val customers = mockk<CustomerChat>(relaxed = true)
    private val staff = mockk<StaffRequests>()
    private val texts = BotTexts(fakeMessages(), "")
    private val service = BotService(bot, customers, staff, texts)
    private val request = UUID.fromString("00000000-0000-0000-0000-000000000001")

    private fun press(type: String = "private", data: String = "take:$request") = service.handle(
        json.readTree(
            """{"update_id":1,"callback_query":{"id":"cb","data":"$data","from":{"id":7,"first_name":"Olga"},""" +
                """"message":{"message_id":3,"chat":{"id":70,"type":"$type"}}}}""",
        ),
    )

    @Test
    fun `private messages go to the chat`() {
        val update = """{"update_id":1,"message":{"from":{"id":5},"chat":{"id":50,"type":"private"},"text":"hi"}}"""
        service.handle(json.readTree(update))
        verify { customers.message(5, 50, any()) }
    }

    @Test
    fun `in a group the bot says nothing`() {
        for (text in listOf("/chatid@lcd_bot", "/start", "hi")) {
            val update = """{"update_id":1,"message":{"from":{"id":5},"chat":{"id":-100,"type":"supergroup"},""" +
                """"text":"$text"}}"""
            service.handle(json.readTree(update))
        }
        verify(exactly = 0) { bot.sendMessage(any(), any()) }
        verify(exactly = 0) { bot.sendMessage(any(), any(), any()) }
        verify(exactly = 0) { customers.message(any(), any(), any()) }
    }

    @Test
    fun `the first to press Take gets the request`() {
        every { staff.take(request, 7) } returns TakeResult.TAKEN
        press()
        verify { bot.answerCallbackQuery("cb", Metadata.Staff.TAKEN_BY_YOU) }
    }

    @Test
    fun `the second sees who was first, also when both pressed at once`() {
        every { staff.take(request, 7) } returns TakeResult.LATE
        every { staff.takenBy(request) } returns "Ivan"
        press()
        verify { bot.answerCallbackQuery("cb", "telegram.staff.taken-by[Ivan]") }

        every { staff.take(request, 7) } throws ObjectOptimisticLockingFailureException("repair_request", request)
        press()
        verify(exactly = 2) { bot.answerCallbackQuery("cb", "telegram.staff.taken-by[Ivan]") }
    }

    @Test
    fun `without a linked account with rights the request is not taken`() {
        every { staff.take(request, 7) } returns TakeResult.NO_RIGHTS
        press()
        verify { bot.answerCallbackQuery("cb", Metadata.Staff.NO_RIGHTS) }
    }

    @Test
    fun `presses in a group or with foreign data take nothing`() {
        press("supergroup")
        press(data = "drop:table")
        verify(exactly = 0) { staff.take(any(), any()) }
        verify(exactly = 2) { bot.answerCallbackQuery("cb", "") }
    }
}
