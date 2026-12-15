package ru.lcdmaster.push.service

import java.net.URI
import java.security.Signature
import java.security.interfaces.ECPrivateKey
import java.security.interfaces.ECPublicKey
import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.util.concurrent.ConcurrentHashMap
import ru.lcdmaster.push.Metadata
import ru.lcdmaster.push.config.PushProperties
import tools.jackson.databind.json.JsonMapper

/**
 * VAPID (RFC 8292): a JWT signed by the server key tells a push service who sends. One token per push
 * service host, reused until half of its 12 hours have passed.
 */
class VapidSigner(properties: PushProperties, private val json: JsonMapper, private val clock: Clock) {
    private val publicKey: String = properties.vapidPublicKey.trim()
    private val privateKey: ECPrivateKey = EcKeys.privateKey(EcKeys.decode(properties.vapidPrivateKey))
    private val subject = properties.subject
    private val tokens = ConcurrentHashMap<String, Token>()

    init {
        EcKeys.publicKey(EcKeys.decode(publicKey))
    }

    /** The Authorization header for a subscription [endpoint]. */
    fun authorization(endpoint: String): String = "vapid t=${token(audience(endpoint))}, k=$publicKey"

    fun token(audience: String): String {
        val now = clock.instant()
        val cached = tokens[audience]
        if (cached != null && now.isBefore(cached.renewAt)) return cached.value
        val lifetime = Duration.ofHours(Metadata.Vapid.TOKEN_HOURS)
        val expiresAt = now.plus(lifetime)
        val claims = mapOf("aud" to audience, "exp" to expiresAt.epochSecond, "sub" to subject)
        val unsigned = part(HEADER) + "." + part(claims)
        val signature = Signature.getInstance(ALGORITHM)
        signature.initSign(privateKey)
        signature.update(unsigned.toByteArray())
        val value = unsigned + "." + EcKeys.encode(signature.sign())
        tokens[audience] = Token(value, now.plus(lifetime.dividedBy(2)))
        return value
    }

    private fun part(value: Any): String = EcKeys.encode(json.writeValueAsBytes(value))

    private class Token(val value: String, val renewAt: Instant)

    companion object {
        /** ES256 wants the raw 64-byte r||s signature, not DER. */
        const val ALGORITHM = "SHA256withECDSAinP1363Format"
        private val HEADER = mapOf("typ" to "JWT", "alg" to "ES256")

        /** The scheme and the host of the push service, without a path. */
        fun audience(endpoint: String): String {
            val uri = URI.create(endpoint)
            val port = if (uri.port == -1) "" else ":" + uri.port
            return uri.scheme + "://" + uri.host + port
        }

        /** A new key pair for lcd.env: the public key (65 bytes) and the private one (32 bytes), base64url. */
        fun generateKeys(): Pair<String, String> {
            val pair = EcKeys.generate()
            return EcKeys.encode(EcKeys.raw(pair.public as ECPublicKey)) to
                EcKeys.encode(EcKeys.raw(pair.private as ECPrivateKey))
        }
    }
}
