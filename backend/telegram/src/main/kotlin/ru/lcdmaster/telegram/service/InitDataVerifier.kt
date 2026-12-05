package ru.lcdmaster.telegram.service

import java.net.URLDecoder
import java.nio.charset.StandardCharsets
import java.security.MessageDigest
import java.time.Clock
import java.util.HexFormat
import java.util.TreeMap
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec
import ru.lcdmaster.telegram.Metadata
import tools.jackson.core.JacksonException
import tools.jackson.databind.json.JsonMapper

/**
 * Checks the launch data of the mini app (core.telegram.org/bots/webapps, "Validating data"):
 * the HMAC-SHA256 of all fields but `hash`, keyed with HMAC("WebAppData", bot token), and an auth_date
 * not older than a day.
 */
class InitDataVerifier(botToken: String, private val json: JsonMapper, private val clock: Clock) {
    private val secret = hmac(Metadata.InitData.KEY_SEED.toByteArray(), botToken.toByteArray())

    /** Telegram user id of genuine and fresh launch data, otherwise null. */
    fun userId(raw: String): Long? {
        val fields = parse(raw) ?: return null
        val hash = fields.remove(Metadata.InitData.HASH_FIELD) ?: return null
        val valid = genuine(fields, hash) && fresh(fields[Metadata.InitData.AUTH_DATE_FIELD])
        return if (valid) user(fields[Metadata.InitData.USER_FIELD]) else null
    }

    /** Sorted "key=value" lines of every field but the hash, signed with the bot key. */
    private fun genuine(fields: TreeMap<String, String>, hash: String): Boolean {
        val check = StringBuilder()
        for ((key, value) in fields) {
            if (check.isNotEmpty()) check.append('\n')
            check.append(key).append('=').append(value)
        }
        val expected = HexFormat.of().formatHex(hmac(secret, check.toString().toByteArray()))
        return MessageDigest.isEqual(expected.toByteArray(), hash.lowercase().toByteArray())
    }

    private fun fresh(authDate: String?): Boolean {
        val seconds = authDate?.toLongOrNull() ?: return false
        val age = clock.instant().epochSecond - seconds
        return age >= -Metadata.InitData.CLOCK_SKEW_SECONDS && age <= Metadata.InitData.MAX_AGE_SECONDS
    }

    private fun user(raw: String?): Long? {
        if (raw == null) return null
        try {
            val id = json.readTree(raw).path("id")
            return if (id.isIntegralNumber) id.asLong() else null
        } catch (_: JacksonException) {
            return null
        }
    }

    /** Query string to sorted fields; a repeated or broken field makes the whole data invalid. */
    private fun parse(raw: String): TreeMap<String, String>? {
        val fields = TreeMap<String, String>()
        for (pair in raw.split('&')) {
            val at = pair.indexOf('=')
            val key = if (at > 0) decode(pair.substring(0, at)) else null
            val value = if (at > 0) decode(pair.substring(at + 1)) else null
            if (key == null || value == null || fields.put(key, value) != null) return null
        }
        return fields
    }

    private fun decode(text: String): String? {
        try {
            return URLDecoder.decode(text, StandardCharsets.UTF_8)
        } catch (_: IllegalArgumentException) {
            return null
        }
    }

    private fun hmac(key: ByteArray, data: ByteArray): ByteArray {
        val mac = Mac.getInstance(Metadata.InitData.HMAC)
        mac.init(SecretKeySpec(key, Metadata.InitData.HMAC))
        return mac.doFinal(data)
    }
}
