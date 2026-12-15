package ru.lcdmaster.push

import com.sun.net.httpserver.Headers
import com.sun.net.httpserver.HttpServer
import io.mockk.every
import io.mockk.mockk
import io.mockk.verify
import java.net.InetSocketAddress
import java.security.interfaces.ECPublicKey
import java.time.Clock
import java.time.Instant
import java.time.ZoneOffset
import java.util.UUID
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.springframework.boot.test.system.CapturedOutput
import org.springframework.boot.test.system.OutputCaptureExtension
import ru.lcdmaster.push.config.PushProperties
import ru.lcdmaster.push.dto.PushMessage
import ru.lcdmaster.push.entity.PushSubscription
import ru.lcdmaster.push.repo.PushSubscriptionRepository
import ru.lcdmaster.push.service.EcKeys
import ru.lcdmaster.push.service.PushSender
import ru.lcdmaster.push.service.SendResult
import ru.lcdmaster.push.service.VapidSigner
import ru.lcdmaster.push.service.WebPushCrypto
import tools.jackson.databind.json.JsonMapper

@ExtendWith(OutputCaptureExtension::class)
class PushSenderTest {
    private val now = Instant.parse("2026-12-15T10:00:00Z")
    private val clock = Clock.fixed(now, ZoneOffset.UTC)
    private val keys = VapidSigner.generateKeys()
    private val properties = PushProperties(keys.first, keys.second, "mailto:test@example.test")
    private val json = JsonMapper()
    private val repo = mockk<PushSubscriptionRepository>(relaxed = true)
    private val sender = PushSender(properties, VapidSigner(properties, json, clock), repo, json, clock)

    private val browser = EcKeys.generate()
    private val auth = ByteArray(16) { (it * 7).toByte() }

    private var status = 201
    private var headers = Headers()
    private var body = ByteArray(0)
    private val server = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0).apply {
        createContext("/") { exchange ->
            headers = exchange.requestHeaders
            body = exchange.requestBody.readAllBytes()
            exchange.sendResponseHeaders(status, -1)
            exchange.close()
        }
        start()
    }

    @AfterEach
    fun stop() = server.stop(0)

    private fun subscription(): PushSubscription {
        val endpoint = "http://127.0.0.1:${server.address.port}/push/secret-endpoint-token"
        val p256dh = EcKeys.encode(EcKeys.raw(browser.public as ECPublicKey))
        val s = PushSubscription(UUID.randomUUID(), endpoint, p256dh, EcKeys.encode(auth), "Mac · Safari", now)
        s.id = UUID.randomUUID()
        return s
    }

    private val message = PushMessage("New request", "iPhone 13, Anna", "requests?status=NEW", "r1")

    @Test
    fun `an encrypted notification goes with the web push headers`() {
        val s = subscription()
        every { repo.save(s) } returns s
        assertEquals(SendResult.SENT, sender.send(s, message))
        assertEquals("86400", headers.getFirst("TTL"))
        assertEquals("high", headers.getFirst("Urgency"))
        assertEquals("aes128gcm", headers.getFirst("Content-Encoding"))
        assertTrue(headers.getFirst("Authorization").startsWith("vapid t="))
        val read = json.readTree(WebPushCrypto.decrypt(body, browser, auth))
        assertEquals("iPhone 13, Anna", read["body"].asString())
        assertEquals(now, s.lastSentAt)
        verify { repo.save(s) }
    }

    @Test
    fun `a gone subscription is deleted`() {
        status = 410
        val s = subscription()
        assertEquals(SendResult.GONE, sender.send(s, message))
        verify { repo.delete(s) }
    }

    @Test
    fun `a failure is logged without the push address`(output: CapturedOutput) {
        status = 500
        val s = subscription()
        assertEquals(SendResult.FAILED, sender.send(s, message))
        assertTrue(output.all.contains(s.id.toString()))
        assertFalse(output.all.contains("secret-endpoint-token"))
        verify(exactly = 0) { repo.delete(any()) }
    }
}
