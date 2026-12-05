package ru.lcdmaster.orders

import io.mockk.every
import io.mockk.mockk
import java.util.Random
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import ru.lcdmaster.common.error.ApiException
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.orders.entity.OrderWord
import ru.lcdmaster.orders.repo.OrderWordRepository
import ru.lcdmaster.orders.repo.RepairOrderRepository
import ru.lcdmaster.orders.service.OrderCodes

class OrderCodesTest {
    private val words = mockk<OrderWordRepository>()
    private val orders = mockk<RepairOrderRepository>()
    private val messages = mockk<Messages>()
    private val codes = OrderCodes(words, orders, messages, Random(42))

    init {
        every { words.findAll() } returns listOf(OrderWord("FOX"), OrderWord("OWL"))
        every { messages.get(Metadata.Number.PREFIX) } returns "Z"
    }

    @Test
    fun `number is letter, dictionary word and two digits`() {
        every { orders.existsByNumber(any()) } returns false
        val number = codes.newNumber()
        assertTrue(Regex("Z-(FOX|OWL)-\\d{2}").matches(number), number)
    }

    @Test
    fun `a taken number is replaced, and after all attempts the error asks to retry`() {
        every { orders.existsByNumber(any()) } returnsMany listOf(true, true, false)
        assertTrue(codes.newNumber().startsWith("Z-"))
        every { orders.existsByNumber(any()) } returns true
        val error = assertThrows<ApiException> { codes.newNumber() }
        assertEquals(Metadata.Errors.NUMBER_EXHAUSTED, error.code)
    }

    @Test
    fun `tracking code is 22 base64url characters and differs each time`() {
        val first = codes.newTrackingCode()
        assertTrue(Regex("[A-Za-z0-9_-]{22}").matches(first), first)
        assertNotEquals(first, codes.newTrackingCode())
    }
}
