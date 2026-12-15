package ru.lcdmaster.push

import java.security.KeyPair
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.Test
import ru.lcdmaster.push.service.EcKeys
import ru.lcdmaster.push.service.WebPushCrypto

/** RFC 8291, appendix A: the same keys and salt give the same message byte for byte. */
class WebPushCryptoTest {
    private val plaintext = "When I grow up, I want to be a watermelon".toByteArray()
    private val senderPrivate = "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw"
    private val senderPublic =
        "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8"
    private val receiverPrivate = "q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94"
    private val receiverPublic =
        "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4"
    private val salt = "DGv6ra1nlYgDCS1FRnbzlw"
    private val auth = "BTBZMqHH6r4Tts7J_aSIgg"
    private val expected =
        "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8w" +
        "EqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN"

    private fun pair(public: String, private: String) =
        KeyPair(EcKeys.publicKey(EcKeys.decode(public)), EcKeys.privateKey(EcKeys.decode(private)))

    @Test
    fun `the RFC 8291 example is encrypted byte for byte`() {
        val body = WebPushCrypto.encrypt(
            plaintext, EcKeys.decode(receiverPublic), EcKeys.decode(auth), EcKeys.decode(salt),
            pair(senderPublic, senderPrivate),
        )
        assertEquals(expected, EcKeys.encode(body))
    }

    @Test
    fun `the receiver reads the RFC example`() {
        val receiver = pair(receiverPublic, receiverPrivate)
        val read = WebPushCrypto.decrypt(EcKeys.decode(expected), receiver, EcKeys.decode(auth))
        assertEquals(String(plaintext), String(read))
    }

    @Test
    fun `every message has its own salt and key`() {
        val receiver = EcKeys.generate()
        val key = EcKeys.raw(receiver.public as java.security.interfaces.ECPublicKey)
        val secret = ByteArray(16) { it.toByte() }
        val first = WebPushCrypto.encrypt(plaintext, key, secret)
        val second = WebPushCrypto.encrypt(plaintext, key, secret)
        assertNotEquals(EcKeys.encode(first), EcKeys.encode(second))
        assertEquals(String(plaintext), String(WebPushCrypto.decrypt(second, receiver, secret)))
    }
}
