package ru.lcdmaster.telegram

import io.mockk.every
import io.mockk.mockk
import io.mockk.verify
import org.junit.jupiter.api.Test
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.telegram.service.BotApi
import ru.lcdmaster.telegram.service.BotService
import ru.lcdmaster.telegram.service.TelegramUsers
import tools.jackson.databind.json.JsonMapper

class BotServiceTest {
    private val json = JsonMapper.builder().build()
    private val bot = mockk<BotApi>(relaxed = true)
    private val users = mockk<TelegramUsers>(relaxed = true)
    private val messages = mockk<Messages>()
    private val service = BotService(bot, users, messages, "https://example.test/lcd")

    init {
        every { messages.get(any()) } answers { firstArg() }
    }

    private fun update(message: String) = json.readTree("""{"update_id":1,"message":$message}""")

    @Test
    fun `start answers with the button that opens the mini app`() {
        service.handle(update("""{"from":{"id":5},"chat":{"id":50},"text":"/start"}"""))
        verify { users.seen(5, 50) }
        verify {
            bot.sendMessage(50, Metadata.Texts.WELCOME, match { markup ->
                markup.toString().contains("https://example.test/lcd/tg/")
            })
        }
    }

    @Test
    fun `own contact links the phone`() {
        val contact = """{"phone_number":"79161234567","user_id":5}"""
        service.handle(update("""{"from":{"id":5},"chat":{"id":50},"contact":$contact}"""))
        verify { users.linkPhone(5, 50, "+79161234567") }
    }

    @Test
    fun `a contact of someone else is not linked`() {
        val contact = """{"phone_number":"79161234567","user_id":6}"""
        service.handle(update("""{"from":{"id":5},"chat":{"id":50},"contact":$contact}"""))
        verify(exactly = 0) { users.linkPhone(any(), any(), any()) }
        verify { bot.sendMessage(50, Metadata.Texts.PHONE_FOREIGN, null) }
    }

    @Test
    fun `a contact shared without a Telegram user id is not linked either`() {
        val contact = """{"phone_number":"79161234567","first_name":"Typed"}"""
        service.handle(update("""{"from":{"id":5},"chat":{"id":50},"contact":$contact}"""))
        verify(exactly = 0) { users.linkPhone(any(), any(), any()) }
    }
}
