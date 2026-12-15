package ru.lcdmaster.orders

import io.mockk.every
import io.mockk.mockk
import io.mockk.verify
import java.time.Clock
import java.time.Instant
import java.time.ZoneOffset
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import ru.lcdmaster.common.contract.CatalogSnapshots
import ru.lcdmaster.common.contract.StaffDirectory
import ru.lcdmaster.common.contract.StaffMember
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.common.error.ApiException
import ru.lcdmaster.dto.PriceSnapshot
import ru.lcdmaster.dto.SnapshotItem
import ru.lcdmaster.orders.dto.DiagnosisChange
import ru.lcdmaster.orders.dto.ItemAdd
import ru.lcdmaster.orders.dto.ItemPrice
import ru.lcdmaster.orders.dto.OrderVersion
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
import ru.lcdmaster.orders.service.OrderCards
import ru.lcdmaster.orders.service.OrderJournal
import ru.lcdmaster.orders.service.OrderStatusService
import ru.lcdmaster.orders.service.OrderWorkService

class OrderWorkServiceTest {
    private val clock = Clock.fixed(Instant.parse("2026-12-05T12:00:00Z"), ZoneOffset.UTC)
    private val orders = mockk<RepairOrderRepository>()
    private val events = mockk<OrderEventRepository>()
    private val staff = mockk<StaffDirectory>()
    private val catalog = mockk<CatalogSnapshots>()
    private val access = OrderAccess(orders, staff)
    private val journal = OrderJournal(events)
    private val cards = mockk<OrderCards>(relaxed = true)
    private val statuses = OrderStatusService(orders, access, journal, cards, clock)
    private val service = OrderWorkService(orders, access, journal, statuses, catalog, clock)

    private val saved = mutableListOf<OrderEvent>()
    private val point = ShopPoint("Point", "Address", null, 1).apply { id = uid(1) }
    private val customer = Customer("+79161234567", null, clock.instant()).apply { id = uid(2) }
    private val order =
        RepairOrder("Z-FOX-01", "code", customer, point, uid(7), "Apple iPhone 13", "p", Instant.EPOCH, "Olga")
            .apply { id = uid(10) }
    private var nextItem = 100

    init {
        every { staff.byUsername("ivan") } returns StaffMember(uid(6), "ivan", "Ivan", setOf(StaffRole.MASTER))
        every { staff.byUsername("olga") } returns StaffMember(uid(5), "olga", "Olga", setOf(StaffRole.SELLER))
        every { orders.findWithDetailsById(uid(10)) } returns order
        every { orders.saveAndFlush(order) } answers {
            for (item in order.items) item.id = item.id ?: uid(nextItem++)
            order
        }
        every { events.save(any()) } answers { firstArg<OrderEvent>().also { saved.add(it) } }
        every { events.findAllByOrderIdOrderByCreatedAtAscIdAsc(uid(10)) } returns emptyList()
        every { catalog.snapshotById(uid(7), listOf(uid(2))) } returns
            PriceSnapshot(uid(7), "Apple iPhone 13", listOf(SnapshotItem(uid(2), "Screen", 5000)))
        every { catalog.snapshotById(uid(7), listOf(uid(3))) } returns
            PriceSnapshot(uid(7), "Apple iPhone 13", listOf(SnapshotItem(uid(3), "Battery", 2500)))
        order.items.add(RepairOrderItem(order, uid(2), "Screen", 5000, 5000, 0).apply { id = uid(50) })
        order.preliminaryRub = 5000
        order.status = OrderStatus.DIAGNOSTICS
    }

    @Test
    fun `a dearer repair waits for approval, the seller marks the customer's consent`() {
        val grown = service.add(uid(10), ItemAdd(serviceId = uid(3)), "ivan")
        assertEquals(7500, grown.totalRub)
        assertEquals(OrderStatus.AWAITING_APPROVAL, order.status)
        assertEquals(listOf(OrderEventType.ITEMS, OrderEventType.STATUS), saved.map { it.type })
        verify(exactly = 1) { cards.announce(order) }

        val agreed = service.agree(uid(10), OrderVersion(), "olga")
        assertEquals(7500, agreed.agreedRub)
        assertEquals("Olga", agreed.agreedByName)
        assertEquals(clock.instant(), agreed.agreedAt)
        assertEquals(OrderStatus.AWAITING_APPROVAL, order.status)

        val again = assertThrows<ApiException> { service.agree(uid(10), OrderVersion(), "olga") }
        assertEquals(Metadata.Errors.NOTHING_TO_AGREE, again.code)
    }

    @Test
    fun `after consent only growth above the agreed sum needs approval again`() {
        order.agreedRub = 8000
        service.add(uid(10), ItemAdd(name = "Cleaning", priceRub = 1000), "ivan")
        assertEquals(OrderStatus.DIAGNOSTICS, order.status)
        service.add(uid(10), ItemAdd(name = "Glue", priceRub = 2500), "ivan")
        assertEquals(OrderStatus.AWAITING_APPROVAL, order.status)
    }

    @Test
    fun `a cheaper repair or a lower price needs no approval`() {
        service.price(uid(10), uid(50), ItemPrice(4500), "ivan")
        assertEquals(OrderStatus.DIAGNOSTICS, order.status)
        assertTrue(order.items.single().manualPrice)
        service.remove(uid(10), uid(50), null, "ivan")
        assertTrue(order.items.isEmpty())
        assertEquals(OrderStatus.DIAGNOSTICS, order.status)
    }

    @Test
    fun `an order without preliminary prices waits for approval on the first priced work`() {
        order.items.clear()
        order.preliminaryRub = null
        service.add(uid(10), ItemAdd(name = "Check", priceRub = 0), "ivan")
        assertEquals(OrderStatus.DIAGNOSTICS, order.status)
        service.add(uid(10), ItemAdd(name = "Board repair", priceRub = 3000), "ivan")
        assertEquals(OrderStatus.AWAITING_APPROVAL, order.status)
    }

    @Test
    fun `prices are frozen, a later catalog change does not touch the order`() {
        service.add(uid(10), ItemAdd(serviceId = uid(3)), "ivan")
        every { catalog.snapshotById(uid(7), listOf(uid(3))) } returns
            PriceSnapshot(uid(7), "Apple iPhone 13", listOf(SnapshotItem(uid(3), "Battery new", 9000)))
        val battery = order.items.last()
        assertEquals("Battery", battery.serviceName)
        assertEquals(2500, battery.catalogPriceRub)
        assertEquals(2500, battery.priceRub)
        assertFalse(battery.manualPrice)
    }

    @Test
    fun `a work by hand needs a name, catalog works need a catalog model`() {
        val noName = assertThrows<ApiException> { service.add(uid(10), ItemAdd(name = " ", priceRub = 1), "ivan") }
        assertEquals(ru.lcdmaster.common.Metadata.Validation.REQUIRED, noName.fields["name"])
        order.modelId = null
        val noModel = assertThrows<ApiException> { service.add(uid(10), ItemAdd(serviceId = uid(3)), "ivan") }
        assertEquals(Metadata.Errors.SERVICES_NEED_MODEL, noModel.fields["serviceId"])
        val unknown = assertThrows<ApiException> { service.price(uid(10), uid(99), ItemPrice(1), "ivan") }
        assertEquals(Metadata.Errors.ITEM_NOT_FOUND, unknown.code)
    }

    @Test
    fun `diagnosis is saved and written to the history`() {
        service.diagnosis(uid(10), DiagnosisChange(" Broken connector "), "ivan")
        assertEquals("Broken connector", order.diagnosis)
        assertEquals(OrderEventType.DIAGNOSIS, saved.single().type)
        service.diagnosis(uid(10), DiagnosisChange(""), "ivan")
        assertNull(order.diagnosis)
    }

    @Test
    fun `nothing changes in an issued order`() {
        order.status = OrderStatus.ISSUED
        val error = assertThrows<ApiException> { service.add(uid(10), ItemAdd(name = "X"), "ivan") }
        assertEquals(Metadata.Errors.ISSUED_READ_ONLY, error.code)
    }
}
