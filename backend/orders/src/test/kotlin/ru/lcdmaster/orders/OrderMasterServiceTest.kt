package ru.lcdmaster.orders

import io.mockk.every
import io.mockk.mockk
import io.mockk.slot
import io.mockk.verify
import java.time.Clock
import java.time.Instant
import java.time.ZoneOffset
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.http.HttpStatus
import ru.lcdmaster.common.contract.StaffDirectory
import ru.lcdmaster.common.contract.StaffMember
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.common.error.ApiException
import ru.lcdmaster.orders.dto.MasterChange
import ru.lcdmaster.orders.dto.OrderStatusChange
import ru.lcdmaster.orders.entity.Customer
import ru.lcdmaster.orders.entity.OrderEvent
import ru.lcdmaster.orders.entity.OrderEventType
import ru.lcdmaster.orders.entity.OrderStatus
import ru.lcdmaster.orders.entity.RepairOrder
import ru.lcdmaster.orders.entity.ShopPoint
import ru.lcdmaster.orders.repo.OrderEventRepository
import ru.lcdmaster.orders.repo.RepairOrderRepository
import ru.lcdmaster.orders.service.OrderAccess
import ru.lcdmaster.orders.service.OrderCards
import ru.lcdmaster.orders.service.OrderJournal
import ru.lcdmaster.orders.service.OrderMasterService
import ru.lcdmaster.orders.service.OrderStatusService

class OrderMasterServiceTest {
    private val clock = Clock.fixed(Instant.parse("2026-12-05T12:00:00Z"), ZoneOffset.UTC)
    private val orders = mockk<RepairOrderRepository>()
    private val events = mockk<OrderEventRepository>()
    private val staff = mockk<StaffDirectory>()
    private val access = OrderAccess(orders, staff)
    private val journal = OrderJournal(events)
    private val service = OrderMasterService(orders, access, journal, staff, clock)
    private val cards = mockk<OrderCards>(relaxed = true)
    private val statuses = OrderStatusService(orders, access, journal, cards, clock)

    private val event = slot<OrderEvent>()
    private val point = ShopPoint("Point", "Address", null, 1).apply { id = uid(1) }
    private val customer = Customer("+79161234567", null, clock.instant()).apply { id = uid(2) }
    private val order = RepairOrder("Z-FOX-01", "code", customer, point, null, "Nokia", "p", Instant.EPOCH, "Olga")
        .apply { id = uid(10) }

    private val ivan = StaffMember(uid(6), "ivan", "Ivan", setOf(StaffRole.MASTER))
    private val petr = StaffMember(uid(7), "petr", "Petr", setOf(StaffRole.MASTER))
    private val olga = StaffMember(uid(5), "olga", "Olga", setOf(StaffRole.SELLER))

    init {
        for (member in listOf(ivan, petr, olga)) {
            every { staff.byUsername(member.username) } returns member
            every { staff.byId(member.id) } returns member
        }
        every { orders.findWithDetailsById(uid(10)) } returns order
        every { orders.saveAndFlush(order) } returns order
        every { events.save(capture(event)) } answers { firstArg() }
        every { events.findAllByOrderIdOrderByCreatedAtAscIdAsc(uid(10)) } returns emptyList()
    }

    @Test
    fun `a master takes a free order, taking it again changes nothing`() {
        val view = service.take(uid(10), null, "ivan")
        assertEquals(uid(6), order.masterId)
        assertEquals("Ivan", view.master!!.name)
        assertEquals(OrderEventType.MASTER, event.captured.type)
        assertEquals("Ivan", event.captured.comment)
        service.take(uid(10), null, "ivan")
        verify(exactly = 1) { events.save(any()) }
    }

    @Test
    fun `an order of another master cannot be taken, seen or moved`() {
        order.masterId = uid(6)
        order.masterName = "Ivan"
        val taken = assertThrows<ApiException> { service.take(uid(10), null, "petr") }
        assertEquals(HttpStatus.FORBIDDEN, taken.status)
        assertEquals(Metadata.Errors.NOT_YOUR_ORDER, taken.code)
        val seen = assertThrows<ApiException> { access.visible(uid(10), petr) }
        assertEquals(Metadata.Errors.NOT_YOUR_ORDER, seen.code)
        val moved = assertThrows<ApiException> {
            statuses.change(uid(10), OrderStatusChange(OrderStatus.DIAGNOSTICS), "petr")
        }
        assertEquals(Metadata.Errors.NOT_YOUR_ORDER, moved.code)
        assertEquals(uid(10), access.visible(uid(10), olga).id)
    }

    @Test
    fun `a master who is also a seller sees every order but cannot take a taken one`() {
        val anna = StaffMember(uid(8), "anna", "Anna", setOf(StaffRole.MASTER, StaffRole.SELLER))
        every { staff.byUsername("anna") } returns anna
        order.masterId = uid(6)
        val error = assertThrows<ApiException> { service.take(uid(10), null, "anna") }
        assertEquals(Metadata.Errors.MASTER_TAKEN, error.code)
    }

    @Test
    fun `a seller cannot take an order, only assign`() {
        val error = assertThrows<ApiException> { service.take(uid(10), null, "olga") }
        assertEquals(HttpStatus.FORBIDDEN, error.status)
        service.change(uid(10), MasterChange(uid(7)), "olga")
        assertEquals(uid(7), order.masterId)
        assertEquals("Olga", event.captured.staffName)
        service.change(uid(10), MasterChange(uid(6)), "olga")
        assertEquals("Ivan", order.masterName)
        service.change(uid(10), MasterChange(null), "olga")
        assertNull(order.masterId)
        assertNull(event.captured.comment)
    }

    @Test
    fun `only an active master can be assigned`() {
        every { staff.byId(uid(99)) } returns null
        val missing = assertThrows<ApiException> { service.change(uid(10), MasterChange(uid(99)), "olga") }
        assertEquals(Metadata.Errors.MASTER_NOT_FOUND, missing.fields["masterId"])
        val seller = assertThrows<ApiException> { service.change(uid(10), MasterChange(uid(5)), "olga") }
        assertEquals(Metadata.Errors.MASTER_NOT_FOUND, seller.fields["masterId"])
    }

    @Test
    fun `an issued order keeps its master`() {
        order.status = OrderStatus.ISSUED
        val error = assertThrows<ApiException> { service.change(uid(10), MasterChange(uid(6)), "olga") }
        assertEquals(Metadata.Errors.ISSUED_READ_ONLY, error.code)
    }
}
