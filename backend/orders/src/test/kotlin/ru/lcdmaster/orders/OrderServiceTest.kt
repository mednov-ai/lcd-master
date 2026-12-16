package ru.lcdmaster.orders

import io.mockk.every
import io.mockk.mockk
import io.mockk.slot
import io.mockk.verify
import java.time.Clock
import java.time.Instant
import java.time.ZoneOffset
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import ru.lcdmaster.common.contract.CatalogSnapshots
import ru.lcdmaster.common.contract.RepairRequests
import ru.lcdmaster.common.contract.StaffDirectory
import ru.lcdmaster.common.contract.StaffMember
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.common.error.ApiException
import ru.lcdmaster.dto.PriceSnapshot
import ru.lcdmaster.dto.ContactChannel
import ru.lcdmaster.dto.RequestDraft
import ru.lcdmaster.dto.SnapshotItem
import ru.lcdmaster.orders.dto.OrderCreate
import ru.lcdmaster.orders.entity.Customer
import ru.lcdmaster.orders.entity.OrderEvent
import ru.lcdmaster.orders.entity.OrderEventType
import ru.lcdmaster.orders.entity.OrderStatus
import ru.lcdmaster.orders.entity.RepairOrder
import ru.lcdmaster.orders.entity.ShopPoint
import ru.lcdmaster.orders.repo.CustomerRepository
import ru.lcdmaster.orders.repo.OrderEventRepository
import ru.lcdmaster.orders.repo.RepairOrderRepository
import ru.lcdmaster.orders.repo.ShopPointRepository
import ru.lcdmaster.orders.service.OrderAccess
import ru.lcdmaster.orders.service.OrderCodes
import ru.lcdmaster.orders.service.OrderCards
import ru.lcdmaster.orders.service.OrderJournal
import ru.lcdmaster.orders.service.OrderService

class OrderServiceTest {
    private val clock = Clock.fixed(Instant.parse("2026-12-05T10:00:00Z"), ZoneOffset.UTC)
    private val orders = mockk<RepairOrderRepository>()
    private val customers = mockk<CustomerRepository>()
    private val points = mockk<ShopPointRepository>()
    private val events = mockk<OrderEventRepository>()
    private val codes = mockk<OrderCodes>()
    private val catalog = mockk<CatalogSnapshots>()
    private val staff = mockk<StaffDirectory>()
    private val requests = mockk<RepairRequests>(relaxed = true)
    private val cards = mockk<OrderCards>(relaxed = true)
    private val service = OrderService(
        orders, customers, points, OrderJournal(events), OrderAccess(orders, staff), codes, catalog, staff,
        requests, cards, clock,
    )

    private val point = ShopPoint("Point", "Address", null, 1).apply { id = uid(1) }
    private val saved = slot<RepairOrder>()
    private val event = slot<OrderEvent>()

    init {
        every { points.findById(uid(1)) } returns Optional.of(point)
        every { points.findById(uid(99)) } returns Optional.empty()
        every { codes.newNumber() } returns "Z-WORD-07"
        every { codes.newTrackingCode() } returns "code"
        every { staff.byUsername("olga") } returns StaffMember(uid(5), "olga", "Olga", setOf(StaffRole.SELLER))
        every { customers.findByPhone(any()) } returns null
        every { customers.save(any()) } answers { firstArg<Customer>().apply { id = uid(3) } }
        every { orders.save(capture(saved)) } answers {
            val order = saved.captured
            order.id = uid(10)
            for ((index, item) in order.items.withIndex()) item.id = uid(100 + index)
            order
        }
        every { events.save(capture(event)) } answers { firstArg() }
        every { events.findAllByOrderIdOrderByCreatedAtAscIdAsc(any()) } returns emptyList()
    }

    private fun form(
        modelId: UUID? = null,
        deviceName: String? = null,
        serviceIds: List<UUID> = emptyList(),
        name: String? = null,
    ) = OrderCreate(
        phone = "8 (916) 123-45-67", name = name, pointId = uid(1), modelId = modelId, deviceName = deviceName,
        serviceIds = serviceIds, problem = " does not turn on ",
    )

    @Test
    fun `catalog model brings frozen prices, the total becomes the preliminary sum`() {
        every { catalog.snapshotById(uid(7), listOf(uid(2), uid(4))) } returns PriceSnapshot(
            uid(7), "Apple iPhone 13",
            listOf(SnapshotItem(uid(2), "Screen", 4990), SnapshotItem(uid(4), "Check", null)),
        )
        val view = service.create(form(modelId = uid(7), serviceIds = listOf(uid(2), uid(4))), "olga")
        val order = saved.captured
        assertEquals("Apple iPhone 13", order.deviceName)
        assertEquals(listOf(4990, null), order.items.map { it.catalogPriceRub })
        assertEquals(4990, order.preliminaryRub)
        assertEquals("does not turn on", order.problem)
        assertEquals("+79161234567", order.customer.phone)
        assertEquals(OrderStatus.ACCEPTED, view.status)
        assertEquals("Z-WORD-07", view.number)
        assertEquals("Olga", order.createdByName)
        assertEquals(OrderEventType.CREATED, event.captured.type)
        assertEquals(uid(5), event.captured.staffId)
        verify { cards.announce(order) }
    }

    @Test
    fun `device typed by hand is saved without catalog prices`() {
        service.create(form(deviceName = " Honor X9b "), "olga")
        assertEquals("Honor X9b", saved.captured.deviceName)
        assertNull(saved.captured.modelId)
        assertTrue(saved.captured.items.isEmpty())
        assertNull(saved.captured.preliminaryRub)
        verify(exactly = 0) { catalog.snapshotById(any(), any()) }
    }

    @Test
    fun `device is required, catalog works need a catalog model`() {
        val noDevice = assertThrows<ApiException> { service.create(form(deviceName = " "), "olga") }
        assertEquals(Metadata.Errors.DEVICE_REQUIRED, noDevice.fields["deviceName"])
        val works = assertThrows<ApiException> {
            service.create(form(deviceName = "Honor", serviceIds = listOf(uid(2))), "olga")
        }
        assertEquals(Metadata.Errors.SERVICES_NEED_MODEL, works.fields["serviceIds"])
    }

    @Test
    fun `bad phone and unknown point are field errors`() {
        val badPhone = form(deviceName = "X").copy(phone = "12345")
        val phone = assertThrows<ApiException> { service.create(badPhone, "olga") }
        assertEquals(Metadata.Errors.PHONE_INVALID, phone.fields["phone"])
        val badPoint = form(deviceName = "X").copy(pointId = uid(99))
        val point = assertThrows<ApiException> { service.create(badPoint, "olga") }
        assertEquals(Metadata.Errors.POINT_NOT_FOUND, point.fields["pointId"])
    }

    @Test
    fun `returning customer keeps the name unless a new one is given`() {
        val known = Customer("+79161234567", "Petr", clock.instant()).apply { id = uid(3) }
        every { customers.findByPhone("+79161234567") } returns known
        service.create(form(deviceName = "X"), "olga")
        assertEquals("Petr", saved.captured.customer.name)
        service.create(form(deviceName = "X", name = "Pyotr"), "olga")
        assertEquals("Pyotr", known.name)
        verify(exactly = 0) { customers.save(any()) }
    }

    @Test
    fun `lookup shows the customer and past orders, an unknown phone gives nothing`() {
        assertNull(service.lookup("+7 916 000-00-00").customer)
        val known = Customer("+79161234567", "Petr", clock.instant()).apply { id = uid(3) }
        every { customers.findByPhone("+79161234567") } returns known
        val past = RepairOrder("Z-OLD-01", "c", known, point, null, "Nokia", "p", clock.instant(), "Olga")
        past.id = uid(11)
        every { orders.findAllByCustomerIdOrderByCreatedAtDesc(uid(3), any()) } returns listOf(past)
        val found = service.lookup("89161234567")
        assertEquals("Petr", found.customer!!.name)
        assertEquals(listOf("Z-OLD-01"), found.orders.map { it.number })
    }

    @Test
    fun `an order from a request keeps the promised prices and closes the request`() {
        every { requests.draft(uid(30)) } returns RequestDraft(
            uid(30), "+79161234567", "Petr", uid(7), null, listOf(SnapshotItem(uid(2), "Screen", 4500)),
            ContactChannel.TELEGRAM,
        )
        every { catalog.snapshotById(uid(7), listOf(uid(2), uid(4))) } returns PriceSnapshot(
            uid(7), "Apple iPhone 13",
            listOf(SnapshotItem(uid(2), "Screen", 4990), SnapshotItem(uid(4), "Glass", 1000)),
        )
        val form = form(modelId = uid(7), serviceIds = listOf(uid(2), uid(4))).copy(requestId = uid(30))
        service.create(form, "olga")
        assertEquals(listOf(4500, 1000), saved.captured.items.map { it.priceRub })
        assertEquals(5500, saved.captured.preliminaryRub)
        assertEquals(uid(30), saved.captured.requestId)
        assertEquals(ContactChannel.TELEGRAM, saved.captured.contactChannel)
        verify { requests.linkOrder(uid(30), uid(10), any(), any(), any()) }
    }

    @Test
    fun `a new tracking code replaces the old one and is written to the history`() {
        val known = Customer("+79161234567", null, clock.instant()).apply { id = uid(3) }
        val order = RepairOrder("Z-OLD-02", "old-code", known, point, null,
            "Nokia", "p", clock.instant(), "Olga").apply { id = uid(12) }
        every { staff.byUsername("admin") } returns StaffMember(uid(9), "admin", "Admin", setOf(StaffRole.ADMIN))
        every { orders.findWithDetailsById(uid(12)) } returns order
        every { orders.saveAndFlush(order) } returns order
        every { codes.newTrackingCode() } returns "new-code"
        val view = service.reissueCode(uid(12), "admin")
        assertEquals("new-code", view.trackingCode)
        assertEquals(OrderEventType.CODE_REISSUED, event.captured.type)
        assertEquals("Admin", event.captured.staffName)
    }
}
