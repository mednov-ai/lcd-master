package ru.lcdmaster.push.service

import java.math.BigInteger
import java.security.AlgorithmParameters
import java.security.KeyFactory
import java.security.KeyPair
import java.security.KeyPairGenerator
import java.security.interfaces.ECPrivateKey
import java.security.interfaces.ECPublicKey
import java.security.spec.ECGenParameterSpec
import java.security.spec.ECParameterSpec
import java.security.spec.ECPoint
import java.security.spec.ECPrivateKeySpec
import java.security.spec.ECPublicKeySpec
import java.util.Base64
import ru.lcdmaster.push.Metadata

/** P-256 keys in the raw form web push uses: a 65-byte uncompressed point and a 32-byte private number. */
object EcKeys {
    private const val UNCOMPRESSED = 0x04
    private const val COORDINATE_BYTES = 32
    private const val ALGORITHM = "EC"

    private val params: ECParameterSpec = AlgorithmParameters.getInstance(ALGORITHM).run {
        init(ECGenParameterSpec(Metadata.Vapid.CURVE))
        getParameterSpec(ECParameterSpec::class.java)
    }

    fun generate(): KeyPair {
        val generator = KeyPairGenerator.getInstance(ALGORITHM)
        generator.initialize(ECGenParameterSpec(Metadata.Vapid.CURVE))
        return generator.generateKeyPair()
    }

    /** A point that is not on the curve or of a wrong length is an [IllegalArgumentException]. */
    fun publicKey(raw: ByteArray): ECPublicKey {
        require(raw.size == Metadata.Vapid.PUBLIC_KEY_BYTES && raw[0].toInt() == UNCOMPRESSED)
        val x = BigInteger(1, raw.copyOfRange(1, 1 + COORDINATE_BYTES))
        val y = BigInteger(1, raw.copyOfRange(1 + COORDINATE_BYTES, raw.size))
        return KeyFactory.getInstance(ALGORITHM).generatePublic(ECPublicKeySpec(ECPoint(x, y), params)) as ECPublicKey
    }

    fun privateKey(raw: ByteArray): ECPrivateKey {
        require(raw.size == Metadata.Vapid.PRIVATE_KEY_BYTES)
        val spec = ECPrivateKeySpec(BigInteger(1, raw), params)
        return KeyFactory.getInstance(ALGORITHM).generatePrivate(spec) as ECPrivateKey
    }

    fun raw(key: ECPublicKey): ByteArray =
        byteArrayOf(UNCOMPRESSED.toByte()) + fixed(key.w.affineX) + fixed(key.w.affineY)

    fun raw(key: ECPrivateKey): ByteArray = fixed(key.s)

    fun decode(base64url: String): ByteArray = Base64.getUrlDecoder().decode(base64url.trim().trimEnd('='))

    fun encode(bytes: ByteArray): String = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)

    /** A big-endian number in exactly 32 bytes: BigInteger may add a sign byte or drop leading zeros. */
    private fun fixed(n: BigInteger): ByteArray {
        val bytes = n.toByteArray()
        if (bytes.size == COORDINATE_BYTES) return bytes
        val out = ByteArray(COORDINATE_BYTES)
        if (bytes.size > COORDINATE_BYTES) {
            System.arraycopy(bytes, bytes.size - COORDINATE_BYTES, out, 0, COORDINATE_BYTES)
        } else {
            System.arraycopy(bytes, 0, out, COORDINATE_BYTES - bytes.size, bytes.size)
        }
        return out
    }
}
