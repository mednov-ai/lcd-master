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
    private var answer = """{"ok":true,"result":{"message_id":77}}"""
    private var status = 200

    init {
        server.createContext("/") { exchange ->
            seen.add(exchange.requestURI.path to exchange.requestBody.readAllBytes().decodeToString())
            val bytes = answer.toByteArray()
            exchange.sendResponseHeaders(status, bytes.size.toLong())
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
    fun `sendMessage posts JSON to the method of the bot, without link previews`() {
        val markup = mapOf("inline_keyboard" to listOf(listOf(mapOf("text" to "Open"))))
        val result = api().sendMessage(1001, "hello", markup)
        assertTrue(result.ok)
        assertEquals(77L, result.messageId)
        val (path, body) = seen.single()
        assertEquals("/bot42:secret/sendMessage", path)
        val sent = json.readTree(body)
        assertEquals(1001, sent["chat_id"].asInt())
        assertEquals("hello", sent["text"].asString())
        assertTrue(sent["link_preview_options"]["is_disabled"].asBoolean())
        assertEquals("Open", sent["reply_markup"]["inline_keyboard"][0][0]["text"].asString())
    }

    @Test
    fun `webhook asks for messages and button presses and carries the secret`() {
        answer = """{"ok":true,"result":true}"""
        assertTrue(api().setWebhook("https://example.test/lcd/api/v1/telegram/webhook", "s3cret"))
        val sent = json.readTree(seen.single().second)
        assertEquals("s3cret", sent["secret_token"].asString())
        val updates = sent["allowed_updates"]
        assertEquals(listOf("message", "callback_query"), listOf(updates[0].asString(), updates[1].asString()))
        assertEquals(2, updates.size())
    }

    @Test
    fun `the menu button goes back to the standard one`() {
        answer = """{"ok":true,"result":true}"""
        assertTrue(api().resetMenuButton())
        val (path, body) = seen.single()
        assertEquals("/bot42:secret/setChatMenuButton", path)
        assertEquals("default", json.readTree(body)["menu_button"]["type"].asString())
    }

    @Test
    fun `edit and answer go to their methods`() {
        api().editMessageText(5, 9, "new", mapOf("inline_keyboard" to emptyList<Any>()))
        api().answerCallbackQuery("cb1", "yours")
        val paths = seen.map { it.first }
        assertEquals(listOf("/bot42:secret/editMessageText", "/bot42:secret/answerCallbackQuery"), paths)
        assertEquals(9, json.readTree(seen[0].second)["message_id"].asInt())
        assertEquals("yours", json.readTree(seen[1].second)["text"].asString())
    }

    @Test
    fun `a blocked bot is told apart, failures are results, not exceptions`() {
        status = 403
        answer = """{"ok":false,"error_code":403,"description":"Forbidden: bot was blocked by the user"}"""
        val blocked = api().sendMessage(1, "x")
        assertFalse(blocked.ok)
        assertTrue(blocked.blocked)
        status = 200
        answer = """{"ok":false,"description":"Bad Request"}"""
        assertFalse(api().sendMessage(1, "x").ok)
        val dead = BotApi(TelegramProperties(botToken = "42:secret", apiUrl = "http://127.0.0.1:9"), json)
        val unreachable = dead.sendMessage(1, "x")
        assertFalse(unreachable.ok)
        assertFalse(unreachable.blocked)
    }
}
