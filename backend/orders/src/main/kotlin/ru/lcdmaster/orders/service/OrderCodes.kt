package ru.lcdmaster.orders.service

import java.security.SecureRandom
import java.util.Base64
import java.util.Random
import org.springframework.stereotype.Service
import ru.lcdmaster.common.error.conflict
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.orders.Metadata
import ru.lcdmaster.orders.repo.OrderWordRepository
import ru.lcdmaster.orders.repo.RepairOrderRepository

/**
 * Order number for people (letter, random word, two random digits) and the secret code of the tracking link.
 * Neither is sequential, so they do not show how many orders there are (AGENTS.md).
 */
@Service
class OrderCodes(
    private val words: OrderWordRepository,
    private val orders: RepairOrderRepository,
    private val messages: Messages,
    private val random: Random = SecureRandom(),
) {
    @Volatile private var dictionary: List<String> = emptyList()

    /** A number no other order has; a repeat is checked before use and guarded by a unique index. */
    fun newNumber(): String {
        val list = words()
        val prefix = messages.get(Metadata.Number.PREFIX)
        for (attempt in 1..Metadata.Number.ATTEMPTS) {
            val word = list[random.nextInt(list.size)]
            val digits = Metadata.Number.DIGITS_FORMAT.format(random.nextInt(Metadata.Number.DIGITS_BOUND))
            val number = prefix + Metadata.Number.SEPARATOR + word + Metadata.Number.SEPARATOR + digits
            if (!orders.existsByNumber(number)) return number
        }
        conflict(Metadata.Errors.NUMBER_EXHAUSTED)
    }

    /** 16 random bytes in base64url: as hard to guess as a random UUID, and shorter in a QR code. */
    fun newTrackingCode(): String {
        val bytes = ByteArray(Metadata.Tracking.CODE_BYTES)
        random.nextBytes(bytes)
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)
    }

    /** The word list changes only with a migration, so it is read once. */
    private fun words(): List<String> {
        if (dictionary.isNotEmpty()) return dictionary
        val loaded = words.findAll().map { it.word }
        check(loaded.isNotEmpty()) { "Table order_word is empty" }
        dictionary = loaded
        return loaded
    }
}
