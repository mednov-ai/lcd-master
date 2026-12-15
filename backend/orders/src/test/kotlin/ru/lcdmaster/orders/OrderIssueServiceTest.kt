package ru.lcdmaster.orders

import io.mockk.every
import io.mockk.mockk
import io.mockk.verify
import java.time.Clock
import java.time.Instant
import java.time.ZoneOffset
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import ru.lcdmaster.common.contract.CatalogSnapshots
import ru.lcdmaster.common.contract.StaffDirectory
import ru.lcdmaster.common.contract.StaffMember
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.common.error.ApiException
import ru.lcdmaster.orders.config.OrdersProperties
import ru.lcdmaster.orders.dto.CommentAdd
import ru.lcdmaster.orders.dto.DiagnosisChange
import ru.lcdmaster.orders.dto.IssueForm
import ru.lcdmaster.orders.dto.ItemAdd
import ru.lcdmaster.orders.dto.MasterChange
import ru.lcdmaster.orders.dto.OrderStatusChange
import ru.lcdmaster.orders.entity.Customer
import ru.lcdmaster.orders.entity.OrderEvent
import ru.lcdmaster.orders.entity.OrderEventType
import ru.lcdmaster.orders.entity.OrderStatus
import ru.lcdmaster.orders.entity.RepairOrder
import ru.lcdmaster.orders.entity.RepairOrderItem
import ru.lcdmaster.orders.entity.ShopPoint
import ru.lcdmaster.orders.repo.OrderEventRepository
import ru.lcdmaster.orders.repo.RepairOrderRepository
import ru.lcdmaster.orders.service.OrderAccess
import ru.lcdmaster.orders.service.OrderIssueService
import ru.lcdmaster.orders.service.OrderCards
import ru.lcdmaster.orders.service.OrderJournal
import ru.lcdmaster.orders.service.OrderMasterService
import ru.lcdmaster.orders.service.OrderStatusService
import ru.lcdmaster.orders.service.OrderWorkService

class OrderIssueServiceTest {
    private val clock = Clock.fixed(Instant.parse("2026-12-05T12:00:00Z"), ZoneOffset.UTC)
    private val orders = mockk<RepairOrderRepository>()
    private val events = mockk<OrderEventRepository>()
    private val staff = mockk<StaffDirectory>()
    private val access = OrderAccess(orders, staff)
    private val journal = OrderJournal(events)
    private val cards = mockk<OrderCards>(relaxed = true)
    private val statuses = OrderStatusService(orders, access, journal, cards, clock)
    private val service =
        OrderIssueService(orders, access, journal, cards, OrdersProperties(defaultWarrantyDays = 60), clock)
    private val works = OrderWorkService(orders, access, journal, statuses, mockk<CatalogSnapshots>(), clock)
    private val masters = OrderMasterService(orders, access, journal, staff, clock)

    private val saved = mutableListOf<OrderEvent>()
    private val point = ShopPoint("Point", "Address", null, 1).apply { id = uid(1) }
    private val customer = Customer("+79161234567", null, clock.instant()).apply { id = uid(2) }
    private val order = RepairOrder("Z-FOX-01", "code", customer, point, null, "Nokia", "p", Instant.EPOCH, "Olga")
        .apply { id = uid(10) }

    init {
        every { staff.byUsername("olga") } returns StaffMember(uid(5), "olga", "Olga", setOf(StaffRole.SELLER))
        every { orders.findWithDetailsById(uid(10)) } returns order
        every { orders.saveAndFlush(order) } returns order
        every { events.save(any()) } answers { firstArg<OrderEvent>().also { saved.add(it) } }
        every { events.findAllByOrderIdOrderByCreatedAtAscIdAsc(uid(10)) } returns emptyList()
        order.items.add(RepairOrderItem(order, null, "Screen", null, 7500, 0).apply { id = uid(50) })
    }

    @Test
    fun `a ready order is issued with the agreed sum and the warranty from the settings`() {
        order.status = OrderStatus.READY
        order.agreedRub = 7000
        val view = service.issue(uid(10), IssueForm(comment = " Paid by card "), "olga")
        assertEquals(OrderStatus.ISSUED, view.status)
        assertEquals(7000, order.paidRub)
        assertEquals(60, order.warrantyDays)
        assertEquals(clock.instant(), order.issuedAt)
        val event = saved.single()
        assertEquals(OrderEventType.ISSUED, event.type)
        assertEquals(OrderStatus.READY, event.statusFrom)
        assertEquals("Paid by card", event.comment)
        verify { cards.announce(order) }
    }

    @Test
    fun `the seller may change the sum and the warranty, without an agreed sum the total is offered`() {
        order.status = OrderStatus.READY
        service.issue(uid(10), IssueForm(warrantyDays = 90), "olga")
        assertEquals(7500, order.paidRub)
        assertEquals(90, order.warrantyDays)
    }

    @Test
    fun `a refused repair is issued without repair, free and without warranty`() {
        order.status = OrderStatus.REFUSED
        service.issue(uid(10), IssueForm(), "olga")
        assertEquals(OrderStatus.ISSUED_UNREPAIRED, order.status)
        assertEquals(0, order.paidRub)
        assertNull(order.warrantyDays)
    }

    @Test
    fun `only a ready or refused order can be issued`() {
        order.status = OrderStatus.IN_REPAIR
        val error = assertThrows<ApiException> { service.issue(uid(10), IssueForm(), "olga") }
        assertEquals(Metadata.Errors.ISSUE_STATUS, error.code)
    }

    @Test
    fun `after issue only comments may be added`() {
        order.status = OrderStatus.READY
        service.issue(uid(10), IssueForm(), "olga")
        val refused = listOf(
            { service.issue(uid(10), IssueForm(), "olga") },
            { statuses.change(uid(10), OrderStatusChange(OrderStatus.IN_REPAIR), "olga") },
            { works.add(uid(10), ItemAdd(name = "X", priceRub = 1), "olga") },
            { works.diagnosis(uid(10), DiagnosisChange("x"), "olga") },
            { masters.change(uid(10), MasterChange(null), "olga") },
        )
        for (attempt in refused) {
            assertEquals(Metadata.Errors.ISSUED_READ_ONLY, assertThrows<ApiException> { attempt() }.code)
        }
        service.comment(uid(10), CommentAdd(" Customer called back "), "olga")
        assertEquals(OrderEventType.COMMENT, saved.last().type)
        assertEquals("Customer called back", saved.last().comment)
    }
}
