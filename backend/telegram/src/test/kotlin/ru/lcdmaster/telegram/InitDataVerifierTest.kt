package ru.lcdmaster.telegram

import java.time.Clock
import java.time.Instant
import java.time.ZoneOffset
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import ru.lcdmaster.telegram.service.InitDataVerifier
import tools.jackson.databind.json.JsonMapper

/**
 * The Telegram docs give the algorithm but no worked example, so the reference string below was signed
 * by an independent Python script (hmac, hashlib) with the same token: key = HMAC("WebAppData", token),
 * hash = HMAC(key, sorted "key=value" lines of every field but hash).
 */
class InitDataVerifierTest {
    private val token = "123456:TEST-token-for-unit-tests"
    private val signedAt = Instant.ofEpochSecond(1_796_461_200)
    private val reference = "auth_date=1796461200&query_id=AAE-test" +
        "&user=%7B%22id%22%3A777000111%2C%22first_name%22%3A%22Anna%22%2C%22language_code%22%3A%22ru%22%7D" +
        "&signature=sig-ignored-by-bot-check" +
        "&hash=7d07a5f1e85236a19351c724da114bb5910daa2a352e15e223321b83943460ec"

    private fun verifier(now: Instant, botToken: String = token) =
        InitDataVerifier(botToken, JsonMapper.builder().build(), Clock.fixed(now, ZoneOffset.UTC))

    @Test
    fun `genuine fresh launch data gives the Telegram user id`() {
        assertEquals(777_000_111L, verifier(signedAt.plusSeconds(3600)).userId(reference))
    }

    @Test
    fun `a changed user is refused`() {
        val forged = reference.replace("777000111", "777000112")
        assertNull(verifier(signedAt).userId(forged))
    }

    @Test
    fun `launch data older than a day is refused`() {
        assertNull(verifier(signedAt.plusSeconds(86_401)).userId(reference))
        assertEquals(777_000_111L, verifier(signedAt.plusSeconds(86_400)).userId(reference))
    }

    @Test
    fun `another bot, a missing hash or broken data are refused`() {
        assertNull(verifier(signedAt, "654321:other-bot").userId(reference))
        assertNull(verifier(signedAt).userId(reference.substringBefore("&hash=")))
        assertNull(verifier(signedAt).userId("garbage"))
        assertNull(verifier(signedAt).userId("$reference&auth_date=1796461200"))
    }
}
