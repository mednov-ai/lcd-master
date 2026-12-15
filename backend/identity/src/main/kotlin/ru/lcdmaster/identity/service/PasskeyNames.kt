package ru.lcdmaster.identity.service

import com.webauthn4j.converter.util.ObjectConverter
import org.springframework.core.io.ClassPathResource
import org.springframework.stereotype.Component
import ru.lcdmaster.common.service.DeviceNames
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.identity.Metadata
import tools.jackson.databind.json.JsonMapper
import java.nio.ByteBuffer
import java.time.Clock
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.UUID

/** authenticatorData: rpIdHash (32 bytes), flags (1), signCount (4), then the AAGUID (16) when AT is set. */
private const val AAGUID_OFFSET = 37
private const val AAGUID_LENGTH = 16
private const val FLAGS_OFFSET = 32
private const val ATTESTED_DATA_FLAG = 0x40
private const val FIRST_REPEAT = 2

/**
 * Name of a passkey added without one (specs/admin-auth): the password manager that keeps it, found by the
 * AAGUID of the authenticator, or else the device and browser from the User-Agent; then the date.
 * The User-Agent is only read here and never logged.
 */
@Component
class PasskeyNames(private val messages: Messages, json: JsonMapper, private val clock: Clock) {
    private val providers: Map<UUID, String> = loadProviders(json)
    private val cbor = ObjectConverter().cborConverter
    private val zone = ZoneId.of(Metadata.PasskeyNames.ZONE)
    private val devices = DeviceNames(messages)

    fun name(attestationObject: ByteArray, userAgent: String?, taken: Collection<String>): String {
        val who = provider(attestationObject) ?: device(userAgent) ?: messages.get(Metadata.PasskeyNames.UNKNOWN)
        val format = DateTimeFormatter.ofPattern(Metadata.PasskeyNames.DATE_PATTERN)
        val date = LocalDate.now(clock.withZone(zone)).format(format)
        val base = messages.get(Metadata.PasskeyNames.NAME, who, date)
        val used = taken.map { it.lowercase() }.toSet()
        var name = base
        var n = FIRST_REPEAT
        while (name.lowercase() in used) name = messages.get(Metadata.PasskeyNames.REPEAT, base, n++)
        return name
    }

    /** The provider of a known AAGUID; the zero AAGUID (Safari, iCloud Keychain) and unknown ones give null. */
    fun provider(attestationObject: ByteArray): String? {
        val aaguid = aaguid(attestationObject) ?: return null
        return providers[aaguid]
    }

    fun device(userAgent: String?): String? = devices.name(userAgent)

    /** CBOR is read by webauthn4j (it comes with Spring Security WebAuthn); the AAGUID sits at a fixed place. */
    @Suppress("TooGenericExceptionCaught", "SwallowedException")
    private fun aaguid(attestationObject: ByteArray): UUID? {
        val authData: ByteArray
        try {
            val map = cbor.readValue(attestationObject, Map::class.java) ?: return null
            authData = map["authData"] as? ByteArray ?: return null
        } catch (e: RuntimeException) {
            return null
        }
        val hasAttestedData = authData.size >= AAGUID_OFFSET + AAGUID_LENGTH &&
            authData[FLAGS_OFFSET].toInt() and ATTESTED_DATA_FLAG != 0
        if (!hasAttestedData) return null
        val buffer = ByteBuffer.wrap(authData, AAGUID_OFFSET, AAGUID_LENGTH)
        val aaguid = UUID(buffer.long, buffer.long)
        if (aaguid.mostSignificantBits == 0L && aaguid.leastSignificantBits == 0L) return null
        return aaguid
    }

    private fun loadProviders(json: JsonMapper): Map<UUID, String> {
        val tree = ClassPathResource(Metadata.PasskeyNames.PROVIDERS).inputStream.use { json.readTree(it) }
        val out = HashMap<UUID, String>()
        for (entry in tree.properties()) {
            // Keys that are not AAGUIDs ("_source") are notes for people.
            if (!entry.key.startsWith("_")) out[UUID.fromString(entry.key)] = entry.value.asString()
        }
        return out
    }
}
