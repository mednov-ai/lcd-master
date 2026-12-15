package ru.lcdmaster

import com.sun.net.httpserver.HttpServer
import java.net.InetSocketAddress
import java.security.KeyPair
import java.security.interfaces.ECPublicKey
import java.time.Instant
import java.util.concurrent.CopyOnWriteArrayList
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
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
import ru.lcdmaster.identity.entity.Account
import ru.lcdmaster.identity.repo.AccountRepository
import ru.lcdmaster.push.repo.PushSubscriptionRepository
import ru.lcdmaster.push.service.EcKeys
import ru.lcdmaster.push.service.VapidSigner
import ru.lcdmaster.push.service.WebPushCrypto
import ru.lcdmaster.support.ApiClient
import ru.lcdmaster.support.IntegrationTest
import tools.jackson.databind.JsonNode

/**
 * Browser notifications end to end (specs/staff-web-push) with a local stand-in for a push service:
 * an employee enables a device, a request from the site arrives encrypted with the model and the name only,
 * a disabled employee and a master get nothing, a gone subscription is dropped.
 */
@ExtendWith(OutputCaptureExtension::class)
class PushIntegrationTest : IntegrationTest() {
    @Autowired lateinit var accounts: AccountRepository
    @Autowired lateinit var encoder: PasswordEncoder
    @Autowired lateinit var subscriptions: PushSubscriptionRepository

    private val password = "Push-pass-42"
    private val auth = ByteArray(16) { (it + 3).toByte() }

    private fun employee(username: String, role: StaffRole): ApiClient {
        if (accounts.findByUsernameIgnoreCase(username) == null) {
            val now = Instant.now()
            val account = Account(username, encoder.encode(password)!!, now, now, fullName = username)
            account.roles = mutableSetOf(role)
            accounts.save(account)
        }
        val c = client("10.70.0.1")
        assertEquals(200, c.post("/api/v1/auth/password", mapOf("username" to username, "password" to password)).status)
        c.refreshCsrf()
        return c
    }

    /** Subscribes a fresh browser key at [path] of the stub; returns the key to read what arrives. */
    private fun enable(c: ApiClient, path: String): KeyPair {
        val browser = EcKeys.generate()
        val form = mapOf(
            "endpoint" to "http://127.0.0.1:${stub.address.port}/$path",
            "keys" to mapOf(
                "p256dh" to EcKeys.encode(EcKeys.raw(browser.public as ECPublicKey)),
                "auth" to EcKeys.encode(auth),
            ),
        )
        val created = c.send(
            "POST", "/api/v1/admin/push/devices", form,
            headers = mapOf("User-Agent" to "Mozilla/5.0 (Macintosh) Version/18.1 Safari/605.1.15"),
        )
        assertEquals(201, created.status, created.body)
        assertEquals("Mac · Safari", created.json!!["name"].asString())
        return browser
    }

    private fun submit(name: String, phone: String) {
        val form = mapOf(
            "name" to name, "phone" to phone, "modelSlug" to "apple-iphone-13", "serviceIds" to emptyList<String>(),
            "comment" to "secret comment", "consent" to true,
        )
        assertEquals(201, client("10.70.0.9").post("/api/v1/requests", form, withCsrf = false).status)
    }

    /** Notifications that reached [path], waiting a little for the ones sent after the commit. */
    private fun received(path: String, expected: Int): List<Delivery> {
        val deadline = System.currentTimeMillis() + WAIT_MS
        while (System.currentTimeMillis() < deadline && SEEN.count { it.path == path } < expected) {
            Thread.sleep(POLL_MS)
        }
        return SEEN.filter { it.path == path }
    }

    private fun read(delivery: Delivery, browser: KeyPair): JsonNode =
        json.readTree(WebPushCrypto.decrypt(delivery.body, browser, auth))

    @Test
    fun `a seller gets an encrypted notification with the model and the name only`(output: CapturedOutput) {
        val olga = employee("push-olga", StaffRole.SELLER)
        val status = olga.get("/api/v1/admin/push").json!!
        assertTrue(status["available"].asBoolean())
        assertEquals(65, EcKeys.decode(status["publicKey"].asString()).size)
        val browser = enable(olga, "olga-device")
        assertEquals(1, olga.get("/api/v1/admin/push").json!!["devices"].size())
        assertFalse(olga.get("/api/v1/admin/push").body.contains("olga-device"))

        submit("Anna", "+7 (916) 555-12-34")

        val delivery = received("olga-device", 1).single()
        assertEquals("aes128gcm", delivery.encoding)
        assertTrue(delivery.authorization.startsWith("vapid t="))
        val message = read(delivery, browser)
        assertTrue(message["body"].asString().contains("iPhone 13"), message.toString())
        assertTrue(message["body"].asString().contains("Anna"))
        assertEquals("requests?status=NEW", message["path"].asString())
        val text = message.toString()
        assertFalse(text.contains("555") || text.contains("secret comment"))
        assertFalse(output.all.contains("olga-device"))
    }

    @Test
    fun `a disabled employee and a master get nothing`() {
        val petr = employee("push-petr", StaffRole.SELLER)
        enable(petr, "petr-device")
        val account = accounts.findByUsernameIgnoreCase("push-petr")!!
        account.enabled = false
        accounts.save(account)
        val master = employee("push-ivan", StaffRole.MASTER)
        assertEquals(403, master.get("/api/v1/admin/push").status)

        val anna = employee("push-anna", StaffRole.ADMIN)
        enable(anna, "anna-device")
        submit("Boris", "+7 (916) 555-00-11")

        assertEquals(1, received("anna-device", 1).size)
        assertTrue(SEEN.none { it.path == "petr-device" })
    }

    @Test
    fun `a gone subscription is dropped and the test notification counts what arrived`() {
        val vera = employee("push-vera", StaffRole.SELLER)
        enable(vera, "vera-device")
        enable(vera, "gone-vera")
        assertEquals(2, vera.get("/api/v1/admin/push").json!!["devices"].size())

        val sent = vera.post("/api/v1/admin/push/test")
        assertEquals(200, sent.status, sent.body)
        assertEquals(1, sent.json!!["sent"].asInt())
        assertEquals(1, vera.get("/api/v1/admin/push").json!!["devices"].size())
        assertTrue(subscriptions.findAll().none { it.endpoint.endsWith("gone-vera") })
    }

    @Test
    fun `an address outside the push services is refused`() {
        val c = employee("push-gleb", StaffRole.SELLER)
        val form = mapOf("endpoint" to "http://10.0.0.5/steal", "keys" to mapOf("p256dh" to "x", "auth" to "y"))
        val refused = c.post("/api/v1/admin/push/devices", form)
        assertEquals(400, refused.status)
        assertTrue(refused.body.contains("endpoint"))
    }

    /** One request to the stand-in push service. */
    class Delivery(val path: String, val encoding: String, val authorization: String, val body: ByteArray)

    companion object {
        private const val WAIT_MS = 5_000L
        private const val POLL_MS = 50L
        private val SEEN = CopyOnWriteArrayList<Delivery>()
        private val KEYS = VapidSigner.generateKeys()

        /** Answers 201 like a push service; paths starting with "gone" answer 410, a removed subscription. */
        private val stub: HttpServer = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0).apply {
            createContext("/") { exchange ->
                val path = exchange.requestURI.path.removePrefix("/")
                val headers = exchange.requestHeaders
                SEEN.add(
                    Delivery(
                        path, headers.getFirst("Content-Encoding"), headers.getFirst("Authorization"),
                        exchange.requestBody.readAllBytes(),
                    ),
                )
                exchange.sendResponseHeaders(if (path.startsWith("gone")) 410 else 201, -1)
                exchange.close()
            }
            start()
        }

        @JvmStatic
        @DynamicPropertySource
        fun push(registry: DynamicPropertyRegistry) {
            registry.add("lcd.push.vapid-public-key") { KEYS.first }
            registry.add("lcd.push.vapid-private-key") { KEYS.second }
            registry.add("lcd.push.subject") { "mailto:test@example.test" }
            registry.add("lcd.push.hosts") { "127.0.0.1" }
            registry.add("lcd.push.plain-http") { "true" }
        }
    }
}
