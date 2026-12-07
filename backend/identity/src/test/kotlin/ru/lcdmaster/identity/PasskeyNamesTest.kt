package ru.lcdmaster.identity

import com.webauthn4j.converter.util.ObjectConverter
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import org.springframework.boot.test.system.CapturedOutput
import org.springframework.boot.test.system.OutputCaptureExtension
import org.springframework.context.support.StaticMessageSource
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.identity.service.PasskeyNames
import tools.jackson.databind.json.JsonMapper
import java.nio.ByteBuffer
import java.time.Clock
import java.time.Instant
import java.time.ZoneOffset
import java.util.UUID

@ExtendWith(OutputCaptureExtension::class)
class PasskeyNamesTest {
    private val source = StaticMessageSource().apply {
        val locale = Messages.LOCALE
        addMessage(Metadata.PasskeyNames.NAME, locale, "{0}, {1}")
        addMessage(Metadata.PasskeyNames.DEVICE_BROWSER, locale, "{0} · {1}")
        addMessage(Metadata.PasskeyNames.UNKNOWN, locale, "Key")
        addMessage(Metadata.PasskeyNames.REPEAT, locale, "{0} ({1})")
        for (device in listOf("IPHONE", "IPAD", "ANDROID", "MAC", "WINDOWS", "LINUX")) {
            addMessage(Metadata.PasskeyNames.DEVICE_PREFIX + device, locale, device.lowercase())
        }
        for (browser in listOf("YANDEX", "EDGE", "FIREFOX", "CHROME", "SAFARI")) {
            addMessage(Metadata.PasskeyNames.BROWSER_PREFIX + browser, locale, browser.lowercase())
        }
    }

    // 21:30 UTC on 7 December is already 8 December in Moscow.
    private val clock = Clock.fixed(Instant.parse("2026-12-07T21:30:00Z"), ZoneOffset.UTC)
    private val names = PasskeyNames(Messages(source), JsonMapper(), clock)

    /** A minimal "none" attestation whose authenticator data carries [aaguid]. */
    private fun attestation(aaguid: UUID?): ByteArray {
        val authData = ByteBuffer.allocate(37 + 16 + 2)
        authData.put(ByteArray(32))
        authData.put(if (aaguid == null) 0x01 else 0x41)
        authData.putInt(0)
        if (aaguid != null) {
            authData.putLong(aaguid.mostSignificantBits)
            authData.putLong(aaguid.leastSignificantBits)
            authData.putShort(0)
        }
        val body = mapOf("fmt" to "none", "attStmt" to emptyMap<String, Any>(), "authData" to authData.array())
        return ObjectConverter().cborConverter.writeValueAsBytes(body)
    }

    private val safariMac =
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15"

    @Test
    fun `a known provider is named by its AAGUID`() {
        val google = attestation(UUID.fromString("ea9b8d66-4d01-1d21-3ce4-b6b48cb575d4"))
        assertEquals("Google, 08.12.2026", names.name(google, safariMac, emptyList()))
    }

    @Test
    fun `the zero AAGUID of Safari is named by device and browser`() {
        assertEquals("mac · safari, 08.12.2026", names.name(attestation(UUID(0, 0)), safariMac, emptyList()))
    }

    @Test
    fun `a name the employee has gets a number`() {
        val taken = listOf("mac · safari, 08.12.2026", "Mac · Safari, 08.12.2026 (2)")
        assertEquals("mac · safari, 08.12.2026 (3)", names.name(attestation(null), safariMac, taken))
    }

    @Test
    fun `nothing known gives a plain key with the date`() {
        assertEquals("Key, 08.12.2026", names.name(byteArrayOf(1, 2, 3), null, emptyList()))
    }

    @ParameterizedTest(name = "{0}")
    @CsvSource(
        delimiter = '|',
        value = [
            "(iPhone; CPU iPhone OS 18_1 like Mac OS X) Version/18.1 Mobile/15E148 Safari/604.1|iphone · safari",
            "(iPhone; CPU iPhone OS 18_1 like Mac OS X) CriOS/131.0 Mobile/15E148 Safari/604.1|iphone · chrome",
            "(Linux; Android 14; SM-S918B) Chrome/131.0 Mobile Safari/537.36|android · chrome",
            "(Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36 Edg/131.0|windows · edge",
            "(Windows NT 10.0; Win64; x64) Chrome/128.0 YaBrowser/24.10 Safari/537.36|windows · yandex",
            "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0|linux · firefox",
        ],
    )
    fun `device and browser from the User-Agent`(userAgent: String, expected: String) {
        assertEquals(expected, names.device(userAgent))
    }

    @Test
    fun `the User-Agent is not written to the log`(output: CapturedOutput) {
        names.name(attestation(UUID(0, 0)), "$safariMac secret-marker", emptyList())
        assertFalse(output.all.contains("secret-marker"))
    }
}
