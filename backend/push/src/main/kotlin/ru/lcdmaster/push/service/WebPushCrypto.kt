package ru.lcdmaster.push.service

import java.nio.ByteBuffer
import java.security.KeyPair
import java.security.SecureRandom
import java.security.interfaces.ECPrivateKey
import java.security.interfaces.ECPublicKey
import javax.crypto.Cipher
import javax.crypto.KeyAgreement
import javax.crypto.Mac
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

/**
 * Message encryption for web push (RFC 8291) in the aes128gcm content coding (RFC 8188): one record,
 * a fresh sender key and salt for every message, so the push service never sees the text.
 */
object WebPushCrypto {
    private const val SALT_BYTES = 16
    private const val KEY_BYTES = 16
    private const val NONCE_BYTES = 12
    private const val SECRET_BYTES = 32
    private const val TAG_BITS = 128
    private const val RECORD_SIZE = 4096
    private const val HEADER_FIXED = SALT_BYTES + 4 + 1
    /** Delimiter of the last (and only) record. */
    private const val LAST_RECORD: Byte = 2
    private const val HMAC = "HmacSHA256"
    private const val KEY_INFO = "WebPush: info"
    private const val CEK_INFO = "Content-Encoding: aes128gcm"
    private const val NONCE_INFO = "Content-Encoding: nonce"

    private val random = SecureRandom()

    /** [receiverKey] is the p256dh of the subscription (65 bytes), [authSecret] its auth (16 bytes). */
    fun encrypt(plaintext: ByteArray, receiverKey: ByteArray, authSecret: ByteArray): ByteArray {
        val salt = ByteArray(SALT_BYTES)
        random.nextBytes(salt)
        return encrypt(plaintext, receiverKey, authSecret, salt, EcKeys.generate())
    }

    /** With a given [salt] and [sender] key, for the test vector of RFC 8291, appendix A. */
    fun encrypt(
        plaintext: ByteArray,
        receiverKey: ByteArray,
        authSecret: ByteArray,
        salt: ByteArray,
        sender: KeyPair,
    ): ByteArray {
        val senderKey = EcKeys.raw(sender.public as ECPublicKey)
        val secret = ecdh(sender.private as ECPrivateKey, EcKeys.publicKey(receiverKey))
        val keys = contentKeys(secret, authSecret, receiverKey, senderKey, salt)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(keys.first, "AES"), GCMParameterSpec(TAG_BITS, keys.second))
        val record = cipher.doFinal(plaintext + LAST_RECORD)
        val header = ByteBuffer.allocate(HEADER_FIXED + senderKey.size)
        header.put(salt).putInt(RECORD_SIZE).put(senderKey.size.toByte()).put(senderKey)
        return header.array() + record
    }

    /** The receiving side, as a browser does it: used by tests to read what was sent. */
    fun decrypt(body: ByteArray, receiver: KeyPair, authSecret: ByteArray): ByteArray {
        val salt = body.copyOfRange(0, SALT_BYTES)
        val idLength = body[SALT_BYTES + 4].toInt()
        val senderKey = body.copyOfRange(HEADER_FIXED, HEADER_FIXED + idLength)
        val receiverKey = EcKeys.raw(receiver.public as ECPublicKey)
        val secret = ecdh(receiver.private as ECPrivateKey, EcKeys.publicKey(senderKey))
        val keys = contentKeys(secret, authSecret, receiverKey, senderKey, salt)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, SecretKeySpec(keys.first, "AES"), GCMParameterSpec(TAG_BITS, keys.second))
        val padded = cipher.doFinal(body, HEADER_FIXED + idLength, body.size - HEADER_FIXED - idLength)
        return padded.copyOfRange(0, padded.indexOfLast { it == LAST_RECORD })
    }

    /** The content key and the nonce (RFC 8291, section 3.4). */
    private fun contentKeys(
        secret: ByteArray,
        authSecret: ByteArray,
        receiverKey: ByteArray,
        senderKey: ByteArray,
        salt: ByteArray,
    ): Pair<ByteArray, ByteArray> {
        val keyInfo = KEY_INFO.toByteArray() + 0 + receiverKey + senderKey
        val ikm = expand(hmac(authSecret, secret), keyInfo, SECRET_BYTES)
        val prk = hmac(salt, ikm)
        val cek = expand(prk, CEK_INFO.toByteArray() + 0, KEY_BYTES)
        val nonce = expand(prk, NONCE_INFO.toByteArray() + 0, NONCE_BYTES)
        return cek to nonce
    }

    private fun ecdh(own: ECPrivateKey, other: ECPublicKey): ByteArray {
        val agreement = KeyAgreement.getInstance("ECDH")
        agreement.init(own)
        agreement.doPhase(other, true)
        return agreement.generateSecret()
    }

    /** HKDF-Expand for one block (length up to 32 bytes). */
    private fun expand(prk: ByteArray, info: ByteArray, length: Int): ByteArray =
        hmac(prk, info + 1).copyOfRange(0, length)

    private fun hmac(key: ByteArray, data: ByteArray): ByteArray {
        val mac = Mac.getInstance(HMAC)
        mac.init(SecretKeySpec(key, HMAC))
        return mac.doFinal(data)
    }
}
