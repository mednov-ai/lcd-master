package ru.lcdmaster.telegram

import com.sun.net.httpserver.HttpServer
import java.net.InetSocketAddress
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import ru.lcdmaster.telegram.config.TelegramProperties
import ru.lcdmaster.telegram.service.BotApi
import tools.jackson.databind.json.JsonMapper

/** Bot API client against a local HTTP stub instead of api.telegram.org. */
class BotApiTest {
    private val json = JsonMapper.builder().build()
    private val server = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0)
    private val seen = mutableListOf<Pair<String, String>>()
    private var answer = """{"ok":true,"result":true}"""

    init {
        server.createContext("/") { exchange ->
            seen.add(exchange.requestURI.path to exchange.requestBody.readAllBytes().decodeToString())
            val bytes = answer.toByteArray()
            exchange.sendResponseHeaders(200, bytes.size.toLong())
            exchange.responseBody.use { it.write(bytes) }
        }
        server.start()
    }

    @AfterEach
    fun stop() = server.stop(0)

    private fun api() = BotApi(
        TelegramProperties(botToken = "42:secret", apiUrl = "http://127.0.0.1:${server.address.port}"),
        json,
    )

    @Test
    fun `sendMessage posts JSON to the method of the bot`() {
        val markup = mapOf("inline_keyboard" to listOf(listOf(mapOf("text" to "Open"))))
        assertTrue(api().sendMessage(1001, "hello", markup))
        val (path, body) = seen.single()
        assertEquals("/bot42:secret/sendMessage", path)
        val sent = json.readTree(body)
        assertEquals(1001, sent["chat_id"].asInt())
        assertEquals("hello", sent["text"].asString())
        assertEquals("Open", sent["reply_markup"]["inline_keyboard"][0][0]["text"].asString())
    }

    @Test
    fun `webhook asks only for messages and carries the secret`() {
        assertTrue(api().setWebhook("https://example.test/lcd/api/v1/telegram/webhook", "s3cret"))
        val sent = json.readTree(seen.single().second)
        assertEquals("s3cret", sent["secret_token"].asString())
        assertEquals("message", sent["allowed_updates"][0].asString())
    }

    @Test
    fun `an answer without ok and an unreachable server are failures, not exceptions`() {
        answer = """{"ok":false,"description":"Bad Request"}"""
        assertFalse(api().sendMessage(1, "x"))
        val dead = BotApi(TelegramProperties(botToken = "42:secret", apiUrl = "http://127.0.0.1:9"), json)
        assertFalse(dead.sendMessage(1, "x"))
    }
}
