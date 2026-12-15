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
import org.springframework.context.MessageSourceResolvable
import org.springframework.http.HttpStatus
import ru.lcdmaster.common.contract.StaffDirectory
import ru.lcdmaster.common.contract.StaffMember
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.common.error.ApiException
import ru.lcdmaster.orders.dto.OrderStatusChange
import ru.lcdmaster.orders.entity.Customer
import ru.lcdmaster.orders.entity.OrderEvent
import ru.lcdmaster.orders.entity.OrderEventType
import ru.lcdmaster.orders.entity.OrderStatus
import ru.lcdmaster.orders.entity.OrderStatus.ACCEPTED
import ru.lcdmaster.orders.entity.OrderStatus.AWAITING_APPROVAL
import ru.lcdmaster.orders.entity.OrderStatus.AWAITING_PART
import ru.lcdmaster.orders.entity.OrderStatus.DIAGNOSTICS
import ru.lcdmaster.orders.entity.OrderStatus.IN_REPAIR
import ru.lcdmaster.orders.entity.OrderStatus.ISSUED
import ru.lcdmaster.orders.entity.OrderStatus.ISSUED_UNREPAIRED
import ru.lcdmaster.orders.entity.OrderStatus.READY
import ru.lcdmaster.orders.entity.OrderStatus.REFUSED
import ru.lcdmaster.orders.entity.RepairOrder
import ru.lcdmaster.orders.entity.ShopPoint
import ru.lcdmaster.orders.repo.OrderEventRepository
import ru.lcdmaster.orders.repo.RepairOrderRepository
import ru.lcdmaster.orders.service.OrderAccess
import ru.lcdmaster.orders.service.OrderCards
import ru.lcdmaster.orders.service.OrderJournal
import ru.lcdmaster.orders.service.OrderStatusService

class OrderStatusServiceTest {
    private val clock = Clock.fixed(Instant.parse("2026-12-05T12:00:00Z"), ZoneOffset.UTC)
    private val orders = mockk<RepairOrderRepository>()
    private val events = mockk<OrderEventRepository>()
    private val staff = mockk<StaffDirectory>()
    private val cards = mockk<OrderCards>(relaxed = true)
    private val service = OrderStatusService(orders, OrderAccess(orders, staff), OrderJournal(events), cards, clock)

    private val event = slot<OrderEvent>()
    private val point = ShopPoint("Point", "Address", null, 1).apply { id = uid(1) }
    private val customer = Customer("+79161234567", null, clock.instant()).apply { id = uid(2) }
    private val order = RepairOrder("Z-FOX-01", "code", customer, point, null, "Nokia", "p", Instant.EPOCH, "Olga")
        .apply { id = uid(10) }

    init {
        every { staff.byUsername("seller") } returns StaffMember(uid(5), "seller", "Olga", setOf(StaffRole.SELLER))
        every { staff.byUsername("master") } returns StaffMember(uid(6), "master", "Ivan", setOf(StaffRole.MASTER))
        every { staff.byUsername("both") } returns
            StaffMember(uid(7), "both", "Anna", setOf(StaffRole.MASTER, StaffRole.SELLER))
        every { orders.findWithDetailsById(uid(10)) } returns order
        every { orders.saveAndFlush(order) } returns order
        every { events.save(capture(event)) } answers { firstArg<OrderEvent>().apply { id = uid(20) } }
        every { events.findAllByOrderIdOrderByCreatedAtAscIdAsc(uid(10)) } returns emptyList()
    }

    /** Allowed manual changes, written out from specs/repair-orders. Issue has its own action. */
    private val allowed: Map<OrderStatus, Set<OrderStatus>> = run {
        val work = setOf(ACCEPTED, DIAGNOSTICS, AWAITING_APPROVAL, AWAITING_PART, IN_REPAIR)
        val table = work.associateWith { work - it + READY + REFUSED }.toMutableMap()
        table[READY] = setOf(IN_REPAIR)
        table[REFUSED] = emptySet()
        table[ISSUED] = emptySet()
        table[ISSUED_UNREPAIRED] = emptySet()
        table
    }

    private fun move(from: OrderStatus, to: OrderStatus, user: String = "seller", comment: String? = null) {
        order.status = from
        service.change(uid(10), OrderStatusChange(to, comment), user)
    }

    @Test
    fun `every allowed change works for a seller and is written to the history`() {
        for ((from, targets) in allowed) {
            for (to in targets) {
                move(from, to, comment = " checked ")
                assertEquals(to, order.status, "$from -> $to")
                assertEquals(OrderEventType.STATUS, event.captured.type)
                assertEquals(from, event.captured.statusFrom)
                assertEquals(to, event.captured.statusTo)
                assertEquals("Olga", event.captured.staffName)
                assertEquals(uid(5), event.captured.staffId)
                assertEquals("checked", event.captured.comment)
                assertEquals(clock.instant(), order.statusChangedAt)
            }
        }
        val moves = allowed.values.sumOf { it.size }
        verify(exactly = moves) { cards.announce(order) }
    }

    @Test
    fun `every other change is refused and leaves the order as it was`() {
        for (from in OrderStatus.entries) {
            for (to in OrderStatus.entries - allowed.getValue(from)) {
                assertThrows<ApiException>("$from -> $to") { move(from, to) }
                assertEquals(from, order.status)
            }
        }
        verify(exactly = 0) { events.save(any()) }
        verify(exactly = 0) { cards.announce(any()) }
    }

    @Test
    fun `accepted straight to issued is a wrong transition with both status names`() {
        val error = assertThrows<ApiException> { move(ACCEPTED, ISSUED) }
        assertEquals(Metadata.Errors.STATUS_TRANSITION, error.code)
        val names = error.args.map { (it as MessageSourceResolvable).codes!!.single() }
        assertEquals(listOf("order.status.name.ACCEPTED", "order.status.name.ISSUED"), names)
    }

    @Test
    fun `ready to issued goes through the issue action, a closed order is read only`() {
        assertEquals(Metadata.Errors.ISSUE_ACTION, assertThrows<ApiException> { move(READY, ISSUED) }.code)
        assertEquals(Metadata.Errors.ISSUED_READ_ONLY, assertThrows<ApiException> { move(ISSUED, IN_REPAIR) }.code)
    }

    @Test
    fun `a master sets only repair statuses`() {
        val issued = assertThrows<ApiException> { move(READY, ISSUED, user = "master") }
        assertEquals(Metadata.Errors.STATUS_MASTER, issued.code)
        assertEquals(HttpStatus.FORBIDDEN, issued.status)
        val refused = assertThrows<ApiException> { move(DIAGNOSTICS, REFUSED, user = "master") }
        assertEquals(Metadata.Errors.STATUS_MASTER, refused.code)
        val back = assertThrows<ApiException> { move(DIAGNOSTICS, ACCEPTED, user = "master") }
        assertEquals(Metadata.Errors.STATUS_MASTER, back.code)

        for (to in OrderStatus.MASTER_TARGETS - DIAGNOSTICS) {
            move(DIAGNOSTICS, to, user = "master")
            assertEquals(to, order.status)
            assertEquals("Ivan", event.captured.staffName)
        }
        move(READY, IN_REPAIR, user = "master")
        assertEquals(IN_REPAIR, order.status)
    }

    @Test
    fun `a master who is also a seller may refuse the repair`() {
        move(DIAGNOSTICS, REFUSED, user = "both")
        assertEquals(REFUSED, order.status)
        assertNull(event.captured.comment)
    }

    @Test
    fun `an old version of the order is a conflict`() {
        order.status = ACCEPTED
        val error = assertThrows<ApiException> {
            service.change(uid(10), OrderStatusChange(DIAGNOSTICS, null, 5), "seller")
        }
        assertEquals(HttpStatus.CONFLICT, error.status)
        assertEquals(ACCEPTED, order.status)
    }
}
