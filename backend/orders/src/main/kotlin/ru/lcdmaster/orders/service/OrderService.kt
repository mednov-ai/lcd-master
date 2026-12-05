package ru.lcdmaster.orders.service

import java.time.Clock
import java.util.UUID
import org.springframework.data.domain.PageRequest
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.contract.CatalogSnapshots
import ru.lcdmaster.common.contract.ServiceUsage
import ru.lcdmaster.common.contract.StaffDirectory
import ru.lcdmaster.common.error.fieldError
import ru.lcdmaster.common.error.notFound
import ru.lcdmaster.common.util.normalizeRussianPhone
import ru.lcdmaster.dto.PriceSnapshot
import ru.lcdmaster.orders.Metadata
import ru.lcdmaster.orders.dto.CustomerLookup
import ru.lcdmaster.orders.dto.OrderCreate
import ru.lcdmaster.orders.dto.OrderView
import ru.lcdmaster.orders.dto.PointView
import ru.lcdmaster.orders.entity.Customer
import ru.lcdmaster.orders.entity.OrderEvent
import ru.lcdmaster.orders.entity.OrderEventType
import ru.lcdmaster.orders.entity.OrderStatus
import ru.lcdmaster.orders.entity.RepairOrder
import ru.lcdmaster.orders.entity.RepairOrderItem
import ru.lcdmaster.orders.repo.CustomerRepository
import ru.lcdmaster.orders.repo.OrderEventRepository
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
    private val events: OrderEventRepository,
    private val codes: OrderCodes,
    private val catalog: CatalogSnapshots,
    private val staff: StaffDirectory,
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
        val snapshot = device.snapshot
        if (snapshot != null) {
            for ((index, item) in snapshot.items.withIndex()) {
                val work = RepairOrderItem(order, item.serviceId, item.serviceName, item.priceRub, item.priceRub, index)
                order.items.add(work)
            }
        }
        if (order.items.isNotEmpty()) order.preliminaryRub = order.total()
        val saved = orders.save(order)
        val created = OrderEvent(saved.id!!, OrderEventType.CREATED, author?.id, authorName, now)
        created.statusTo = OrderStatus.ACCEPTED
        events.save(created)
        return view(saved)
    }

    @Transactional(readOnly = true)
    fun get(id: UUID): OrderView {
        val order = orders.findWithDetailsById(id) ?: notFound(Metadata.Errors.NOT_FOUND)
        return view(order)
    }

    private fun view(order: RepairOrder): OrderView =
        order.view(events.findAllByOrderIdOrderByCreatedAtAscIdAsc(order.id!!))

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

    private fun clean(value: String?): String? {
        val trimmed = value?.trim()
        if (trimmed.isNullOrEmpty()) return null
        return trimmed
    }
}

/** Services used in orders cannot be deleted from the catalog. */
@Service
class OrderServiceUsage(private val items: RepairOrderItemRepository) : ServiceUsage {
    @Transactional(readOnly = true)
    override fun isServiceUsed(serviceId: UUID) = items.existsByServiceId(serviceId)
}
