package ru.lcdmaster.orders

import io.mockk.every
import io.mockk.mockk
import io.mockk.slot
import io.mockk.verify
import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.time.ZoneOffset
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.context.ApplicationEventPublisher
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.dto.OrderStatusChanged
import ru.lcdmaster.orders.entity.Customer
import ru.lcdmaster.orders.entity.OrderStatus
import ru.lcdmaster.orders.entity.RepairOrder
import ru.lcdmaster.orders.entity.RepairOrderItem
import ru.lcdmaster.orders.entity.ShopPoint
import ru.lcdmaster.orders.repo.OrderEventRepository
import ru.lcdmaster.orders.repo.RepairOrderRepository
import ru.lcdmaster.orders.service.ClientOrderService
import ru.lcdmaster.orders.service.OrderCards
import ru.lcdmaster.orders.service.TrackService

class ClientOrderServiceTest {
    private val now = Instant.parse("2026-12-11T12:00:00Z")
    private val clock = Clock.fixed(now, ZoneOffset.UTC)
    private val orders = mockk<RepairOrderRepository>()
    private val messages = mockk<Messages> { every { get(any(), *anyVararg()) } answers { firstArg() } }
    private val publisher = mockk<ApplicationEventPublisher>(relaxed = true)
    private val cards = OrderCards(messages, publisher)
    private val service = ClientOrderService(orders, TrackService(orders, mockk<OrderEventRepository>(), clock), cards)

    private val point = ShopPoint("Sovkhoznaya 18", "Sovkhoznaya 18", "+79636564312", 1).apply { id = uid(1) }
    private val customer = Customer("+79161234567", "Petr", now).apply { id = uid(2) }
    private val code = "A".repeat(22)

    private fun order(number: String, code: String, created: Instant, status: OrderStatus): RepairOrder {
        val order = RepairOrder(number, code, customer, point, null, "Nokia", "p", created, "Olga")
        order.status = status
        return order
    }

    @Test
    fun `a card shows the preliminary sum with from until a sum is agreed`() {
        val order = order("Z-FOX-01", code, now, OrderStatus.DIAGNOSTICS)
        order.items.add(RepairOrderItem(order, uid(3), "Screen", 4500, 4500, 0, fromPrice = true))
        order.preliminaryRub = 4500
        every { orders.findByTrackingCode(code) } returns order

        val card = service.byCode(code)!!
        assertEquals("Z-FOX-01", card.number)
        assertEquals("order.status.name.DIAGNOSTICS", card.statusName)
        assertEquals(4500, card.sumRub)
        assertTrue(card.sumFrom)
        assertFalse(card.closed)

        order.agreedRub = 5000
        val agreed = service.byCode(code)!!
        assertEquals(5000, agreed.sumRub)
        assertFalse(agreed.sumFrom)
    }

    @Test
    fun `a bad, unknown or expired code gives no card`() {
        assertNull(service.byCode("bad code!"))
        every { orders.findByTrackingCode(any()) } returns null
        assertNull(service.byCode(code))

        val old = order("Z-FOX-02", code, now, OrderStatus.ISSUED)
        old.issuedAt = now.minus(Duration.ofDays(200))
        old.warrantyDays = 90
        every { orders.findByTrackingCode(code) } returns old
        assertNull(service.byCode(code))
    }

    @Test
    fun `orders by phone and by code come once, unfinished first, then the newest`() {
        val issued = order("Z-A-01", "c1", now, OrderStatus.ISSUED).apply { issuedAt = now; warrantyDays = 90 }
        val older = order("Z-B-02", "c2", now.minusSeconds(100), OrderStatus.IN_REPAIR)
        val newer = order("Z-C-03", "c3", now.minusSeconds(10), OrderStatus.READY)
        every { orders.findAllByCustomerPhoneOrderByCreatedAtDesc("+79161234567", any()) } returns
            listOf(issued, newer, older)
        every { orders.findAllByTrackingCodeIn(listOf("c2")) } returns listOf(older)

        val list = service.forCustomer("+79161234567", listOf("c2"))
        assertEquals(listOf("Z-C-03", "Z-B-02", "Z-A-01"), list.map { it.number })
    }

    @Test
    fun `without a phone only opened codes are looked up`() {
        every { orders.findAllByTrackingCodeIn(listOf("c2")) } returns emptyList()
        assertEquals(emptyList<Any>(), service.forCustomer(null, listOf("c2")))
        verify(exactly = 0) { orders.findAllByCustomerPhoneOrderByCreatedAtDesc(any(), any()) }
    }

    @Test
    fun `the announcement carries the card, the phone to find subscribers, the total and the point`() {
        val order = order("Z-FOX-01", code, now, OrderStatus.AWAITING_APPROVAL)
        order.preliminaryRub = 4500
        order.items.add(RepairOrderItem(order, uid(3), "Screen", 4500, 4500, 0))
        order.items.add(RepairOrderItem(order, null, "Glue", null, 900, 1))

        cards.announce(order)
        val event = slot<OrderStatusChanged>()
        verify { publisher.publishEvent(capture(event)) }
        assertEquals("AWAITING_APPROVAL", event.captured.card.status)
        assertEquals("+79161234567", event.captured.customerPhone)
        assertEquals(5400, event.captured.totalRub)
        assertEquals("Sovkhoznaya 18", event.captured.pointAddress)
        assertEquals("+79636564312", event.captured.pointPhone)
    }
}
