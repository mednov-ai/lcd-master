package ru.lcdmaster.orders

import io.mockk.every
import io.mockk.mockk
import io.mockk.verify
import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.time.ZoneOffset
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.http.HttpStatus
import ru.lcdmaster.common.error.ApiException
import ru.lcdmaster.orders.entity.Customer
import ru.lcdmaster.orders.entity.OrderEvent
import ru.lcdmaster.orders.entity.OrderEventType
import ru.lcdmaster.orders.entity.OrderStatus
import ru.lcdmaster.orders.entity.RepairOrder
import ru.lcdmaster.orders.entity.ShopPoint
import ru.lcdmaster.orders.repo.OrderEventRepository
import ru.lcdmaster.orders.repo.RepairOrderRepository
import ru.lcdmaster.orders.service.TrackService

class TrackServiceTest {
    private val now = Instant.parse("2026-12-05T12:00:00Z")
    private val clock = Clock.fixed(now, ZoneOffset.UTC)
    private val orders = mockk<RepairOrderRepository>()
    private val events = mockk<OrderEventRepository>()
    private val service = TrackService(orders, events, clock)

    private val point = ShopPoint("Sovkhoznaya 18", "Khimki", "+79636564312", 1).apply { id = uid(1) }
    private val customer = Customer("+79161234567", "Petr", now).apply { id = uid(2) }
    private val order = RepairOrder("Z-FOX-01", "secretcode", customer, point, null, "Nokia", "p", now, "Olga")
        .apply { id = uid(10) }

    init {
        every { orders.findByTrackingCode("secretcode") } returns order
        every { orders.findByTrackingCode(neq("secretcode")) } returns null
        val created = OrderEvent(uid(10), OrderEventType.CREATED, uid(5), "Olga", now)
        created.statusTo = OrderStatus.ACCEPTED
        val comment = OrderEvent(uid(10), OrderEventType.COMMENT, uid(5), "Olga", now).apply { comment = "inside" }
        val ready = OrderEvent(uid(10), OrderEventType.STATUS, uid(6), "Ivan", now)
        ready.statusTo = OrderStatus.READY
        every { events.findAllByOrderIdOrderByCreatedAtAscIdAsc(uid(10)) } returns listOf(created, comment, ready)
    }

    @Test
    fun `history has only statuses, the point appears when the device is ready`() {
        assertNull(service.track("secretcode", "a1").pickup)
        order.status = OrderStatus.READY
        val view = service.track("secretcode", "a1")
        assertEquals(listOf(OrderStatus.ACCEPTED, OrderStatus.READY), view.history.map { it.status })
        assertEquals("+79636564312", view.pickup!!.phone)
    }

    @Test
    fun `unknown, malformed and old codes give the same not found`() {
        val codes = listOf("unknown", "../admin", "x".repeat(40))
        for (code in codes) {
            val error = assertThrows<ApiException> { service.track(code, "a2") }
            assertEquals(HttpStatus.NOT_FOUND, error.status)
            assertEquals(Metadata.Errors.NOT_FOUND, error.code)
        }
        verify(exactly = 1) { orders.findByTrackingCode(any()) }
    }

    @Test
    fun `an issued order is visible for the warranty and a month more`() {
        order.status = OrderStatus.ISSUED
        order.warrantyDays = 90
        order.issuedAt = now.minus(Duration.ofDays(119))
        assertNotNull(service.track("secretcode", "a3"))
        order.issuedAt = now.minus(Duration.ofDays(121))
        val gone = assertThrows<ApiException> { service.track("secretcode", "a3") }
        assertEquals(Metadata.Errors.NOT_FOUND, gone.code)
    }

    @Test
    fun `too many lookups from one address are refused, another address still works`() {
        for (i in 1..Metadata.Tracking.PER_WINDOW) {
            assertThrows<ApiException> { service.track("guess$i", "a4") }
        }
        val refused = assertThrows<ApiException> { service.track("secretcode", "a4") }
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, refused.status)
        assertNotNull(service.track("secretcode", "a5"))
    }
}
