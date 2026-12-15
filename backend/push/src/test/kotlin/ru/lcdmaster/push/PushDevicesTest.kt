package ru.lcdmaster.push

import io.mockk.every
import io.mockk.mockk
import io.mockk.slot
import io.mockk.verify
import java.security.interfaces.ECPublicKey
import java.time.Clock
import java.time.Instant
import java.time.ZoneOffset
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.http.HttpStatus
import ru.lcdmaster.common.error.ApiException
import ru.lcdmaster.common.service.DeviceNames
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.push.config.PushProperties
import ru.lcdmaster.push.dto.PushKeys
import ru.lcdmaster.push.dto.PushSubscriptionForm
import ru.lcdmaster.push.entity.PushSubscription
import ru.lcdmaster.push.repo.PushSubscriptionRepository
import ru.lcdmaster.push.service.EcKeys
import ru.lcdmaster.push.service.PushDevices
import ru.lcdmaster.push.service.VapidSigner

class PushDevicesTest {
    private val now = Instant.parse("2026-12-15T10:00:00Z")
    private val clock = Clock.fixed(now, ZoneOffset.UTC)
    private val keys = VapidSigner.generateKeys()
    private val on = PushProperties(keys.first, keys.second, "mailto:test@example.test")
    private val repo = mockk<PushSubscriptionRepository>(relaxed = true)
    private val deviceNames = mockk<DeviceNames> { every { name(any()) } returns "Mac · Safari" }
    private val messages = mockk<Messages> { every { get(any(), *anyVararg()) } answers { firstArg() } }
    private val olga = UUID.randomUUID()
    private val ivan = UUID.randomUUID()

    private fun devices(properties: PushProperties = on) =
        PushDevices(repo, properties, deviceNames, messages, clock, null)

    private val p256dh = EcKeys.encode(EcKeys.raw(EcKeys.generate().public as ECPublicKey))
    private val auth = EcKeys.encode(ByteArray(16))

    private fun form(endpoint: String = "https://fcm.googleapis.com/fcm/send/abc") =
        PushSubscriptionForm(endpoint, PushKeys(p256dh, auth))

    private fun saved() {
        val captured = slot<PushSubscription>()
        every { repo.save(capture(captured)) } answers {
            captured.captured.id = captured.captured.id ?: UUID.randomUUID()
            captured.captured
        }
    }

    @Test
    fun `a new browser becomes a device of the account`() {
        saved()
        every { repo.findByEndpoint(any()) } returns null
        val device = devices().enable(olga, form(), "UA")
        assertEquals("Mac · Safari", device.name)
        verify { repo.save(match { it.accountId == olga && it.endpoint == "https://fcm.googleapis.com/fcm/send/abc" }) }
    }

    @Test
    fun `a browser enabled from another account moves to it`() {
        saved()
        val existing = PushSubscription(ivan, "https://web.push.apple.com/x", "old", "old", "Old", now)
        existing.id = UUID.randomUUID()
        every { repo.findByEndpoint("https://web.push.apple.com/x") } returns existing
        devices().enable(olga, form("https://web.push.apple.com/x"), "UA")
        assertEquals(olga, existing.accountId)
        assertEquals(p256dh, existing.p256dh)
    }

    @Test
    fun `an address outside the push services is an error of the endpoint field`() {
        for (bad in listOf(
            "https://evil.example/fcm.googleapis.com", "http://fcm.googleapis.com/x",
            "https://fcm.googleapis.com:8443/x",
            "https://push.apple.com.evil.example/x", "https://user@fcm.googleapis.com/x", "not a url",
        )) {
            val error = assertThrows<ApiException> { devices().enable(olga, form(bad), "UA") }
            assertEquals(Metadata.Errors.ENDPOINT_INVALID, error.fields["endpoint"], bad)
        }
        verify(exactly = 0) { repo.save(any()) }
    }

    @Test
    fun `keys that are not P-256 are an error of the keys field`() {
        val error = assertThrows<ApiException> {
            devices().enable(olga, PushSubscriptionForm("https://fcm.googleapis.com/x", PushKeys("AAAA", auth)), "UA")
        }
        assertEquals(Metadata.Errors.KEYS_INVALID, error.fields["keys"])
    }

    @Test
    fun `the eleventh device pushes out the oldest`() {
        saved()
        every { repo.findByEndpoint(any()) } returns null
        val own = (1..11).map { PushSubscription(olga, "https://fcm.googleapis.com/$it", p256dh, auth, "D$it", now) }
        every { repo.findAllByAccountIdOrderByCreatedAtAsc(olga) } returns own
        devices().enable(olga, form(), "UA")
        verify { repo.deleteAll(listOf(own[0])) }
    }

    @Test
    fun `someone else's device is not found`() {
        val other = PushSubscription(ivan, "https://fcm.googleapis.com/1", p256dh, auth, "D", now)
        val id = UUID.randomUUID()
        every { repo.findById(id) } returns Optional.of(other)
        val error = assertThrows<ApiException> { devices().remove(olga, id) }
        assertEquals(HttpStatus.NOT_FOUND, error.status)
        verify(exactly = 0) { repo.delete(any()) }
    }

    @Test
    fun `without keys notifications are off`() {
        val off = devices(PushProperties())
        val status = off.status(olga)
        assertFalse(status.available)
        assertNull(status.publicKey)
        val error = assertThrows<ApiException> { off.enable(olga, form(), "UA") }
        assertEquals(HttpStatus.CONFLICT, error.status)
        assertEquals(HttpStatus.CONFLICT, assertThrows<ApiException> { off.test(olga) }.status)
    }
}
