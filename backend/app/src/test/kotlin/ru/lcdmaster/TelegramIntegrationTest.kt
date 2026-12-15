package ru.lcdmaster

import com.sun.net.httpserver.HttpServer
import java.net.InetSocketAddress
import java.time.Instant
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.atomic.AtomicLong
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.system.CapturedOutput
import org.springframework.boot.test.system.OutputCaptureExtension
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.test.context.DynamicPropertyRegistry
import org.springframework.test.context.DynamicPropertySource
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.identity.entity.Account
import ru.lcdmaster.identity.repo.AccountRepository
import ru.lcdmaster.support.ApiClient
import ru.lcdmaster.support.IntegrationTest
import ru.lcdmaster.telegram.Metadata
import ru.lcdmaster.telegram.repo.TgUserRepository
import tools.jackson.databind.JsonNode
import tools.jackson.databind.json.JsonMapper
import ru.lcdmaster.orders.Metadata as OrdersMetadata

/**
 * The bot end to end (specs/telegram-bot) with a local Bot API stub: employees link their Telegram from the
 * admin, a request from the site reaches linked sellers and is taken once in an account name, order statuses
 * reach subscribers, no personal data in the log.
 */
@ExtendWith(OutputCaptureExtension::class)
class TelegramIntegrationTest : IntegrationTest() {
    @Autowired lateinit var accounts: AccountRepository
    @Autowired lateinit var encoder: PasswordEncoder
    @Autowired lateinit var tgUsers: TgUserRepository
    @Autowired lateinit var messages: Messages

    private val password = "Telegram-pass-42"

    private fun seller(
        username: String,
        address: String,
        name: String = "Seller",
        role: StaffRole = StaffRole.SELLER,
    ): ApiClient {
        if (accounts.findByUsernameIgnoreCase(username) == null) {
            val now = Instant.now()
            val account = Account(username, encoder.encode(password)!!, now, now, fullName = name)
            account.roles = mutableSetOf(role)
            accounts.save(account)
        }
        val c = client(address)
        assertEquals(200, c.post("/api/v1/auth/password", mapOf("username" to username, "password" to password)).status)
        c.refreshCsrf()
        return c
    }

    private fun order(seller: ApiClient, phone: String): JsonNode {
        val point = seller.get("/api/v1/admin/points").json!![0]["id"].asString()
        val form = mapOf(
            "phone" to phone, "pointId" to point, "deviceName" to "Nokia 3310", "serviceIds" to emptyList<String>(),
            "problem" to "no sound",
        )
        val created = seller.post("/api/v1/admin/orders", form)
        assertEquals(201, created.status, created.body)
        return created.json!!
    }

    private fun update(c: ApiClient, body: String, secret: String = SECRET) = c.send(
        "POST", "/api/v1/telegram/webhook", body, withCsrf = false,
        headers = mapOf("X-Telegram-Bot-Api-Secret-Token" to secret),
    )

    private fun message(c: ApiClient, user: Long, fields: String) =
        update(c, """{"update_id":1,"message":{"from":{"id":$user},"chat":{"id":$user,"type":"private"},$fields}}""")

    /** The employee gets a one-time link in the admin and opens it from Telegram user [user]. */
    private fun linkTelegram(staff: ApiClient, user: Long) {
        val link = staff.post("/api/v1/admin/telegram/me/link")
        assertEquals(200, link.status, link.body)
        val url = link.json!!["url"].asString()
        assertTrue(url.startsWith("https://t.me/lcd_test_bot?start=staff_"), url)
        val start = """"text":"/start ${url.substringAfter("start=")}""""
        assertEquals(200, message(client("10.60.1.$user"), user, start).status)
        assertTrue(staff.get("/api/v1/admin/telegram/me").json!!["linked"].asBoolean())
    }

    private fun press(user: Long, requestId: String) = update(
        client("10.60.0.3"),
        """{"update_id":2,"callback_query":{"id":"cb$user-$requestId","data":"take:$requestId",""" +
            """"from":{"id":$user,"first_name":"Tg$user"},""" +
            """"message":{"message_id":1,"chat":{"id":$user,"type":"private"}}}}""",
    )

    private fun answer(user: Long, requestId: String): String = SEEN.filter { it.first == "answerCallbackQuery" }
        .map { it.second }.single { it["callback_query_id"].asString() == "cb$user-$requestId" }["text"].asString()

    private fun submit(name: String, phone: String): String {
        val form = mapOf(
            "name" to name, "phone" to phone, "serviceIds" to emptyList<String>(), "comment" to "cracked",
            "consent" to true,
        )
        val sent = client("10.60.0.2").post("/api/v1/requests", form, withCsrf = false)
        assertEquals(201, sent.status, sent.body)
        return sent.json!!["id"].asString()
    }

    /** Bot API calls of [method] to [chat] so far, waiting a little for the ones sent after a commit. */
    private fun calls(method: String, chat: Long, expected: Int): List<JsonNode> {
        val deadline = System.currentTimeMillis() + WAIT_MS
        var found = callsNow(method, chat)
        while (found.size < expected && System.currentTimeMillis() < deadline) {
            Thread.sleep(POLL_MS)
            found = callsNow(method, chat)
        }
        return found
    }

    private fun callsNow(method: String, chat: Long): List<JsonNode> {
        val out = mutableListOf<JsonNode>()
        for ((name, body) in SEEN) {
            if (name == method && body.path("chat_id").asLong() == chat) out.add(body)
        }
        return out
    }

    @Test
    fun `webhook checks the secret and links only the sender's own contact`() {
        val c = client("10.60.0.1")
        val own = """"contact":{"phone_number":"+79160001122","user_id":9001}"""
        val wrong = """{"update_id":1,"message":{"from":{"id":9001},"chat":{"id":9001,"type":"private"},$own}}"""
        assertEquals(403, update(c, wrong, secret = "wrong").status)
        assertNull(tgUsers.findByTelegramUserId(9001))

        assertEquals(200, message(c, 9001, """"contact":{"phone_number":"+79160003344","user_id":42}""").status)
        assertNull(tgUsers.findByTelegramUserId(9001)!!.phone)

        assertEquals(200, message(c, 9001, own).status)
        assertEquals("+79160001122", tgUsers.findByTelegramUserId(9001)!!.phone)
    }

    @Test
    fun `the mini app API is gone`() {
        val c = client("10.60.0.9")
        for (path in listOf("/api/v1/tg/orders", "/api/v1/tg/me")) {
            assertTrue(c.get(path).status in setOf(401, 403, 404), path)
        }
        val form = mapOf("phone" to "+79160000000", "consent" to true)
        assertTrue(c.post("/api/v1/tg/requests", form, withCsrf = false).status in setOf(401, 403, 404))
    }

    @Test
    fun `linked sellers get a request, take it once in their account name, a revoked role takes nothing`(
        output: CapturedOutput,
    ) {
        val olga = seller("tg-olga", "10.60.0.11", "Olga Petrova")
        val ivan = seller("tg-ivan", "10.60.0.12", "Ivan Sidorov")
        val gone = seller("tg-gone", "10.60.0.13", "Gone Seller")
        val master = seller("tg-master", "10.60.0.14", "Max Master", StaffRole.MASTER)
        assertEquals(403, master.post("/api/v1/admin/telegram/me/link").status)
        linkTelegram(olga, OLGA)
        linkTelegram(ivan, IVAN)
        linkTelegram(gone, GONE)
        val disabled = accounts.findByUsernameIgnoreCase("tg-gone")!!
        disabled.enabled = false
        accounts.save(disabled)

        val requestId = submit("Zoya Staffcase", "+7 916 000-91-91")
        val toOlga = calls("sendMessage", OLGA, 2).filter { it["text"].asString().contains("Zoya Staffcase") }
        val toIvan = calls("sendMessage", IVAN, 2).filter { it["text"].asString().contains("Zoya Staffcase") }
        assertEquals(1, toOlga.size)
        assertEquals(1, toIvan.size)
        assertTrue(toOlga[0]["text"].asString().contains("+79160009191"))
        assertEquals("take:$requestId", toOlga[0]["reply_markup"]["inline_keyboard"][0][0]["callback_data"].asString())
        assertTrue(callsNow("sendMessage", GONE).none { it["text"].asString().contains("Zoya Staffcase") })

        assertEquals(200, press(OLGA, requestId).status)
        assertEquals(200, press(IVAN, requestId).status)
        assertEquals(messages.get(Metadata.Staff.TAKEN_BY_YOU), answer(OLGA, requestId))
        assertEquals(messages.get(Metadata.Staff.TAKEN_BY, "Olga Petrova"), answer(IVAN, requestId))
        val row = olga.get("/api/v1/admin/requests").json!!["items"].single { it["id"].asString() == requestId }
        assertEquals("IN_PROGRESS", row["status"].asString())
        assertEquals("Olga Petrova", row["takenByName"].asString())
        val taken = messages.get(Metadata.Staff.BY, messages.get(Metadata.Staff.IN_PROGRESS), "Olga Petrova")
        assertTrue(calls("editMessageText", IVAN, 1).last()["text"].asString().contains(taken))

        val point = olga.get("/api/v1/admin/points").json!![0]
        val visit = mapOf(
            "version" to row["version"].asLong(), "pointId" to point["id"].asString(),
            "visitAt" to Instant.now().plusSeconds(VISIT_IN_SECONDS).toString(),
        )
        val waiting = olga.post("/api/v1/admin/requests/$requestId/visit", visit)
        assertEquals(200, waiting.status, waiting.body)
        val after = calls("editMessageText", IVAN, 2).last()["text"].asString()
        assertTrue(after.contains(point["name"].asString()) && after.contains("Olga Petrova"), after)
        assertTrue(calls("editMessageText", OLGA, 2).last()["text"].asString() == after)

        val ivanAccount = accounts.findByUsernameIgnoreCase("tg-ivan")!!
        ivanAccount.roles = mutableSetOf(StaffRole.MASTER)
        accounts.save(ivanAccount)
        val second = submit("Yana Staffcase", "+7 916 000-92-92")
        assertEquals(200, press(IVAN, second).status)
        assertEquals(messages.get(Metadata.Staff.NO_RIGHTS), answer(IVAN, second))
        val secondRow = olga.get("/api/v1/admin/requests").json!!["items"].single { it["id"].asString() == second }
        assertEquals("NEW", secondRow["status"].asString())

        assertFalse(output.all.contains("9160009191"), "phone in the log")
        assertFalse(output.all.contains("Zoya Staffcase"), "name in the log")
    }

    @Test
    fun `order statuses reach the customer by phone and by the receipt code, intermediate ones do not`() {
        val c = client("10.60.0.5")
        val byPhone = 9101L
        val byCode = 9102L
        assertEquals(200, message(c, byPhone, """"contact":{"phone_number":"79160007788","user_id":$byPhone}""").status)

        val staff = seller("tg-seller2", "10.60.0.6")
        val order = order(staff, "+7 916 000-77-88")
        val number = order["number"].asString()
        val accepted = calls("sendMessage", byPhone, 2).map { it["text"].asString() }
        val acceptedText = messages.get(Metadata.Notify.ACCEPTED, number, "Nokia 3310")
        assertTrue(accepted.any { it.startsWith(acceptedText) }, accepted.toString())

        val code = order["trackingCode"].asString()
        assertEquals(200, message(c, byCode, """"text":"/start $code"""").status)
        val card = calls("sendMessage", byCode, 1).single()["text"].asString()
        assertTrue(card.contains(number) && card.contains("/o/$code"), card)

        val id = order["id"].asString()
        val before = callsNow("sendMessage", byPhone).size
        assertEquals(200, staff.post("/api/v1/admin/orders/$id/status", mapOf("status" to "DIAGNOSTICS")).status)
        assertEquals(200, staff.post("/api/v1/admin/orders/$id/status", mapOf("status" to "READY")).status)
        val toPhone = calls("sendMessage", byPhone, before + 1).drop(before).map { it["text"].asString() }
        val toCode = calls("sendMessage", byCode, 2).drop(1).map { it["text"].asString() }
        assertEquals(1, toPhone.size, toPhone.toString())
        val address = staff.get("/api/v1/admin/points").json!![0]["address"].asString()
        val ready = messages.get(Metadata.Notify.READY, number, "Nokia 3310", address)
        assertTrue(toPhone.single().startsWith(ready), toPhone.toString())
        assertEquals(toPhone, toCode)

        assertEquals(200, message(c, byCode, """"text":"${messages.get(Metadata.Buttons.ORDERS)}"""").status)
        val list = calls("sendMessage", byCode, 3).last()["text"].asString()
        val readyName = messages.get(OrdersMetadata.Status.NAME_PREFIX + "READY")
        assertTrue(list.contains(number) && list.contains(readyName), list)
    }

    companion object {
        private const val TOKEN = "777:integration-test-token"
        private const val SECRET = "integration-webhook-secret"
        private const val VISIT_IN_SECONDS = 3_600L
        private const val OLGA = 8101L
        private const val IVAN = 8102L
        private const val GONE = 8103L
        private const val WAIT_MS = 5_000L
        private const val POLL_MS = 50L
        private val mapper = JsonMapper.builder().build()
        private val messageIds = AtomicLong(1)

        /** Bot API calls the stub got: the method and the JSON body. */
        private val SEEN = CopyOnWriteArrayList<Pair<String, JsonNode>>()

        private val stub: HttpServer = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0).apply {
            createContext("/") { exchange ->
                val method = exchange.requestURI.path.substringAfterLast('/')
                SEEN.add(method to mapper.readTree(exchange.requestBody.readAllBytes()))
                val bytes = """{"ok":true,"result":{"message_id":${messageIds.incrementAndGet()}}}""".toByteArray()
                exchange.sendResponseHeaders(200, bytes.size.toLong())
                exchange.responseBody.use { it.write(bytes) }
            }
            start()
        }

        @JvmStatic
        @DynamicPropertySource
        fun telegram(registry: DynamicPropertyRegistry) {
            registry.add("lcd.telegram.bot-token") { TOKEN }
            registry.add("lcd.telegram.webhook-secret") { SECRET }
            registry.add("lcd.telegram.api-url") { "http://127.0.0.1:${stub.address.port}" }
            registry.add("lcd.telegram.bot-username") { "lcd_test_bot" }
            registry.add("lcd.site.public-url") { "https://example.test/lcd" }
        }
    }
}
