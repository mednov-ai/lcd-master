package ru.lcdmaster.push

import java.security.Signature
import java.time.Clock
import java.time.Instant
import java.time.ZoneOffset
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import ru.lcdmaster.push.config.PushProperties
import ru.lcdmaster.push.service.EcKeys
import ru.lcdmaster.push.service.VapidSigner
import tools.jackson.databind.json.JsonMapper

class VapidSignerTest {
    private val keys = VapidSigner.generateKeys()
    private val properties = PushProperties(keys.first, keys.second, "mailto:test@example.test")
    private val json = JsonMapper()
    private val start = Instant.parse("2026-12-15T10:00:00Z")

    private fun signer(clock: Clock) = VapidSigner(properties, json, clock)

    @Test
    fun `generated keys have the lengths web push needs`() {
        assertEquals(65, EcKeys.decode(keys.first).size)
        assertEquals(32, EcKeys.decode(keys.second).size)
    }

    @Test
    fun `the token is signed by the server key for the push service host`() {
        val header = signer(Clock.fixed(start, ZoneOffset.UTC))
            .authorization("https://fcm.googleapis.com/fcm/send/abc:def")
        assertTrue(header.startsWith("vapid t="))
        assertTrue(header.endsWith(", k=${keys.first}"))
        val token = header.removePrefix("vapid t=").substringBefore(",")
        val parts = token.split(".")
        val claims = json.readTree(EcKeys.decode(parts[1]))
        assertEquals("https://fcm.googleapis.com", claims["aud"].asString())
        assertEquals("mailto:test@example.test", claims["sub"].asString())
        assertEquals(start.epochSecond + 12 * 3600, claims["exp"].asLong())
        assertEquals("ES256", json.readTree(EcKeys.decode(parts[0]))["alg"].asString())

        val verify = Signature.getInstance(VapidSigner.ALGORITHM)
        verify.initVerify(EcKeys.publicKey(EcKeys.decode(keys.first)))
        verify.update("${parts[0]}.${parts[1]}".toByteArray())
        assertTrue(verify.verify(EcKeys.decode(parts[2])))
    }

    @Test
    fun `a token is reused for six hours, then renewed`() {
        var now = start
        val clock = object : Clock() {
            override fun getZone() = ZoneOffset.UTC
            override fun withZone(zone: java.time.ZoneId?) = this
            override fun instant() = now
        }
        val signer = signer(clock)
        val first = signer.token("https://web.push.apple.com")
        now = start.plusSeconds(5 * 3600)
        assertEquals(first, signer.token("https://web.push.apple.com"))
        now = start.plusSeconds(7 * 3600)
        assertNotEquals(first, signer.token("https://web.push.apple.com"))
    }
}
