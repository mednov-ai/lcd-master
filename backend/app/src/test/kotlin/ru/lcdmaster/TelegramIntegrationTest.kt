package ru.lcdmaster

import java.net.URLEncoder
import java.nio.charset.StandardCharsets
import java.time.Instant
import java.util.HexFormat
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.test.context.TestPropertySource
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.identity.entity.Account
import ru.lcdmaster.identity.repo.AccountRepository
import ru.lcdmaster.support.ApiClient
import ru.lcdmaster.support.IntegrationTest
import ru.lcdmaster.telegram.repo.TgUserRepository

/** Bot webhook and mini-app API with a token set; Bot API calls go to a closed local port and fail quietly. */
@TestPropertySource(
    properties = [
        "lcd.telegram.bot-token=$TOKEN",
        "lcd.telegram.webhook-secret=$SECRET",
        "lcd.telegram.api-url=http://127.0.0.1:9",
        "lcd.site.public-url=https://example.test/lcd",
    ],
)
class TelegramIntegrationTest : IntegrationTest() {
    @Autowired lateinit var accounts: AccountRepository
    @Autowired lateinit var encoder: PasswordEncoder
    @Autowired lateinit var tgUsers: TgUserRepository

    private val password = "Telegram-pass-42"

    private fun seller(username: String, address: String): ApiClient {
        if (accounts.findByUsernameIgnoreCase(username) == null) {
            val now = Instant.now()
            val account = Account(username, encoder.encode(password)!!, now, now, fullName = "Seller")
            account.roles = mutableSetOf(StaffRole.SELLER)
            accounts.save(account)
        }
        val c = client(address)
        assertEquals(200, c.post("/api/v1/auth/password", mapOf("username" to username, "password" to password)).status)
        c.refreshCsrf()
        return c
    }

    private fun order(seller: ApiClient, phone: String): String {
        val point = seller.get("/api/v1/admin/points").json!![0]["id"].asString()
        val form = mapOf(
            "phone" to phone, "pointId" to point, "deviceName" to "Nokia 3310", "serviceIds" to emptyList<String>(),
            "problem" to "no sound",
        )
        val created = seller.post("/api/v1/admin/orders", form)
        assertEquals(201, created.status, created.body)
        return created.json!!["trackingCode"].asString()
    }

    /** Launch data signed like Telegram does, for user [userId]. */
    private fun launch(userId: Long, authDate: Long = Instant.now().epochSecond): String {
        val user = """{"id":$userId,"first_name":"Test"}"""
        val fields = sortedMapOf("auth_date" to authDate.toString(), "query_id" to "q", "user" to user)
        val check = fields.entries.joinToString("\n") { "${it.key}=${it.value}" }
        val secret = hmac("WebAppData".toByteArray(), TOKEN.toByteArray())
        val hash = HexFormat.of().formatHex(hmac(secret, check.toByteArray()))
        val parts = mutableListOf<String>()
        for ((key, value) in fields) parts.add(key + "=" + URLEncoder.encode(value, StandardCharsets.UTF_8))
        val query = parts.joinToString("&")
        return "$query&hash=$hash"
    }

    private fun hmac(key: ByteArray, data: ByteArray): ByteArray {
        val mac = Mac.getInstance("HmacSHA256")
        mac.init(SecretKeySpec(key, "HmacSHA256"))
        return mac.doFinal(data)
    }

    private fun tg(c: ApiClient, method: String, path: String, userId: Long, body: Any? = null) =
        c.send(method, path, body, withCsrf = false, headers = mapOf("X-Telegram-Init-Data" to launch(userId)))

    private fun webhook(c: ApiClient, secret: String, message: String) = c.send(
        "POST", "/api/v1/telegram/webhook", """{"update_id":1,"message":$message}""", withCsrf = false,
        headers = mapOf("X-Telegram-Bot-Api-Secret-Token" to secret),
    )

    @Test
    fun `webhook checks the secret and links only the sender's own contact`() {
        val c = client("10.60.0.1")
        val own = """{"from":{"id":9001},"chat":{"id":9001},""" +
            """"contact":{"phone_number":"+79160001122","user_id":9001}}"""
        assertEquals(403, webhook(c, "wrong", own).status)
        assertNull(tgUsers.findByTelegramUserId(9001))

        val foreign = """{"from":{"id":9001},"chat":{"id":9001},""" +
            """"contact":{"phone_number":"+79160003344","user_id":42}}"""
        assertEquals(200, webhook(c, SECRET, foreign).status)
        assertNull(tgUsers.findByTelegramUserId(9001)!!.phone)

        assertEquals(200, webhook(c, SECRET, own).status)
        assertEquals("+79160001122", tgUsers.findByTelegramUserId(9001)!!.phone)
    }

    @Test
    fun `forged or stale launch data opens nothing`() {
        val c = client("10.60.0.2")
        val forged = launch(9002).replace("9002", "9003")
        val headers = mapOf("X-Telegram-Init-Data" to forged)
        assertEquals(401, c.send("GET", "/api/v1/tg/orders", null, withCsrf = false, headers = headers).status)
        val stale = mapOf("X-Telegram-Init-Data" to launch(9002, Instant.now().epochSecond - 90_000))
        assertEquals(401, c.send("GET", "/api/v1/tg/me", null, withCsrf = false, headers = stale).status)
        assertEquals(401, c.get("/api/v1/tg/me").status)
    }

    @Test
    fun `an order opened by code stays in the list, phone orders go away after unlinking`() {
        val staff = seller("tg-seller1", "10.60.0.3")
        val byCode = order(staff, "+7 916 000-55-66")
        val byPhone = order(staff, "+7 916 000-77-88")
        val c = client("10.60.0.4")
        val user = 9004L

        val card = tg(c, "GET", "/api/v1/tg/orders/$byCode", user)
        assertEquals(200, card.status, card.body)
        assertEquals("Nokia 3310", card.json!!["deviceName"].asString())
        assertTrue(card.json!!.path("customer").isMissingNode, "the card has no personal data")
        assertEquals(listOf(byCode), codes(tg(c, "GET", "/api/v1/tg/orders", user)))

        val own = """{"from":{"id":$user},"chat":{"id":$user},""" +
            """"contact":{"phone_number":"79160007788","user_id":$user}}"""
        assertEquals(200, webhook(c, SECRET, own).status)
        assertEquals("+79160007788", tg(c, "GET", "/api/v1/tg/me", user).json!!["phone"].asString())
        assertEquals(setOf(byCode, byPhone), codes(tg(c, "GET", "/api/v1/tg/orders", user)).toSet())

        assertEquals(200, tg(c, "DELETE", "/api/v1/tg/me/phone", user).status)
        assertEquals(listOf(byCode), codes(tg(c, "GET", "/api/v1/tg/orders", user)))
        assertEquals(404, tg(c, "GET", "/api/v1/tg/orders/unknown-code", user).status)
    }

    private fun codes(list: ru.lcdmaster.support.ApiResponse): List<String> {
        val out = mutableListOf<String>()
        for (row in list.json!!) out.add(row["code"].asString())
        return out
    }

    @Test
    fun `a request from the mini app is marked Telegram in the admin`() {
        val c = client("10.60.0.5")
        val form = mapOf(
            "name" to "Tg client", "phone" to "+7 916 000-99-00", "serviceIds" to emptyList<String>(),
            "comment" to "from the mini app", "consent" to true,
        )
        val sent = tg(c, "POST", "/api/v1/tg/requests", 9005, form)
        assertEquals(201, sent.status, sent.body)
        val staff = seller("tg-seller2", "10.60.0.6")
        val list = staff.get("/api/v1/admin/requests").json!!["items"]
        var source: String? = null
        for (row in list) if (row["name"].asString() == "Tg client") source = row["source"].asString()
        assertEquals("TELEGRAM", source)
    }
}

private const val TOKEN = "777:integration-test-token"
private const val SECRET = "integration-webhook-secret"
