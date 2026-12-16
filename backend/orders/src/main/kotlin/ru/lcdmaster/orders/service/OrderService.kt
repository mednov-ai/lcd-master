package ru.lcdmaster.orders.service

import java.time.Clock
import java.util.UUID
import org.springframework.data.domain.PageRequest
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.contract.CatalogSnapshots
import ru.lcdmaster.common.contract.RepairRequests
import ru.lcdmaster.common.contract.ServiceUsage
import ru.lcdmaster.common.contract.StaffDirectory
import ru.lcdmaster.common.error.fieldError
import ru.lcdmaster.common.util.normalizeRussianPhone
import ru.lcdmaster.dto.PriceSnapshot
import ru.lcdmaster.dto.RequestDraft
import ru.lcdmaster.dto.SnapshotItem
import ru.lcdmaster.orders.Metadata
import ru.lcdmaster.orders.dto.CustomerLookup
import ru.lcdmaster.orders.dto.OrderCreate
import ru.lcdmaster.orders.dto.OrderView
import ru.lcdmaster.orders.dto.PointView
import ru.lcdmaster.orders.entity.Customer
import ru.lcdmaster.orders.entity.OrderEventType
import ru.lcdmaster.orders.entity.OrderStatus
import ru.lcdmaster.orders.entity.RepairOrder
import ru.lcdmaster.orders.entity.RepairOrderItem
import ru.lcdmaster.orders.repo.CustomerRepository
import ru.lcdmaster.orders.repo.RepairOrderItemRepository
import ru.lcdmaster.orders.repo.RepairOrderRepository
import ru.lcdmaster.orders.repo.ShopPointRepository

/** Device of a new order: a catalog model with a price snapshot, or a name typed by hand. */
private class Device(val modelId: UUID?, val name: String, val snapshot: PriceSnapshot?)

@Service
class OrderService(
    private val orders: RepairOrderRepository,
    private val customers: CustomerRepository,
    private val points: ShopPointRepository,
    private val journal: OrderJournal,
    private val access: OrderAccess,
    private val codes: OrderCodes,
    private val catalog: CatalogSnapshots,
    private val staff: StaffDirectory,
    private val requests: RepairRequests,
    private val cards: OrderCards,
    private val clock: Clock,
) {
    @Transactional(readOnly = true)
    fun points(): List<PointView> = points.findAllByOrderByPosition().map { it.view() }

    /** Customer by phone with the latest orders, so the seller sees a returning customer at once. */
    @Transactional(readOnly = true)
    fun lookup(rawPhone: String): CustomerLookup {
        val phone = normalizeRussianPhone(rawPhone) ?: fieldError("phone", Metadata.Errors.PHONE_INVALID)
        val customer = customers.findByPhone(phone) ?: return CustomerLookup(phone, null, emptyList())
        val latest = PageRequest.of(0, Metadata.Limits.PAST_ORDERS)
        val past = orders.findAllByCustomerIdOrderByCreatedAtDesc(customer.id!!, latest)
        return CustomerLookup(phone, customer.view(), past.map { it.brief() })
    }

    @Transactional
    fun create(form: OrderCreate, username: String): OrderView {
        val phone = normalizeRussianPhone(form.phone) ?: fieldError("phone", Metadata.Errors.PHONE_INVALID)
        val point = points.findById(form.pointId!!).orElse(null)
            ?: fieldError("pointId", Metadata.Errors.POINT_NOT_FOUND)
        val requestId = form.requestId
        val draft = if (requestId == null) null else requests.draft(requestId)
        val promised = if (draft == null) emptyMap() else prices(draft)
        val device = device(form)
        val author = staff.byUsername(username)
        val authorName = author?.name ?: username
        val now = clock.instant()
        val order = RepairOrder(
            codes.newNumber(), codes.newTrackingCode(), customer(phone, form.name), point,
            device.modelId, device.name, form.problem.trim(), now, authorName,
        )
        order.imei = clean(form.imei)
        order.appearance = clean(form.appearance)
        order.kit = clean(form.kit)
        order.comment = clean(form.comment)
        order.dueAt = form.dueAt
        order.requestId = requestId
        order.contactChannel = form.contactChannel ?: draft?.contactChannel
        val snapshot = device.snapshot
        if (snapshot != null) addWorks(order, snapshot, promised)
        val saved = orders.save(order)
        val created = journal.record(saved, OrderEventType.CREATED, author, authorName, now)
        created.statusTo = OrderStatus.ACCEPTED
        cards.announce(saved)
        if (requestId != null) requests.linkOrder(requestId, saved.id!!, saved.number, author?.id, authorName)
        return journal.view(saved)
    }

    @Transactional(readOnly = true)
    fun get(id: UUID, username: String): OrderView {
        val order = access.visible(id, access.actor(username))
        return journal.view(order)
    }

    /** New secret code of the tracking link, when the old link was sent to the wrong person. */
    @Transactional
    fun reissueCode(id: UUID, username: String): OrderView {
        val actor = access.actor(username)
        val order = access.visible(id, actor)
        order.trackingCode = codes.newTrackingCode()
        journal.record(order, OrderEventType.CODE_REISSUED, actor, actor.name, clock.instant())
        return journal.view(orders.saveAndFlush(order))
    }

    /** Catalog works with frozen prices; a price promised in the request wins over today's catalog price. */
    private fun addWorks(order: RepairOrder, snapshot: PriceSnapshot, promised: Map<UUID, SnapshotItem>) {
        for ((index, item) in snapshot.items.withIndex()) {
            val price = promised[item.serviceId] ?: item
            val work = RepairOrderItem(order, item.serviceId, item.serviceName, price.priceRub, price.priceRub, index)
            work.fromPrice = price.fromPrice
            order.items.add(work)
        }
        if (order.items.isNotEmpty()) order.preliminaryRub = order.total()
    }

    private fun prices(draft: RequestDraft): Map<UUID, SnapshotItem> = draft.items.associateBy { it.serviceId }

    private fun device(form: OrderCreate): Device {
        val modelId = form.modelId
        if (modelId != null) {
            val snapshot = catalog.snapshotById(modelId, form.serviceIds)
            return Device(modelId, snapshot.modelName, snapshot)
        }
        if (form.serviceIds.isNotEmpty()) fieldError("serviceIds", Metadata.Errors.SERVICES_NEED_MODEL)
        val name = clean(form.deviceName) ?: fieldError("deviceName", Metadata.Errors.DEVICE_REQUIRED)
        return Device(null, name, null)
    }

    /** Known customer by phone; a name given at the counter replaces the old one. */
    private fun customer(phone: String, rawName: String?): Customer {
        val name = clean(rawName)
        val existing = customers.findByPhone(phone) ?: return customers.save(Customer(phone, name, clock.instant()))
        if (name != null) existing.name = name
        return existing
    }
}

/** Services used in orders cannot be deleted from the catalog. */
@Service
class OrderServiceUsage(private val items: RepairOrderItemRepository) : ServiceUsage {
    @Transactional(readOnly = true)
    override fun isServiceUsed(serviceId: UUID) = items.existsByServiceId(serviceId)
}
