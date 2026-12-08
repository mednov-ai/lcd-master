package ru.lcdmaster.orders.service

import java.time.Clock
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.contract.CatalogSnapshots
import ru.lcdmaster.common.contract.StaffMember
import ru.lcdmaster.common.error.badRequest
import ru.lcdmaster.common.error.conflict
import ru.lcdmaster.common.error.fieldError
import ru.lcdmaster.common.error.notFound
import ru.lcdmaster.orders.Metadata
import ru.lcdmaster.orders.dto.DiagnosisChange
import ru.lcdmaster.orders.dto.ItemAdd
import ru.lcdmaster.orders.dto.ItemPrice
import ru.lcdmaster.orders.dto.OrderVersion
import ru.lcdmaster.orders.dto.OrderView
import ru.lcdmaster.orders.entity.OrderEventType
import ru.lcdmaster.orders.entity.OrderStatus
import ru.lcdmaster.orders.entity.RepairOrder
import ru.lcdmaster.orders.entity.RepairOrderItem
import ru.lcdmaster.orders.repo.RepairOrderRepository
import ru.lcdmaster.common.Metadata as CommonMetadata

/**
 * Diagnosis, works and prices of an order (specs/repair-orders, "Diagnosis, works and approval").
 * A total above the agreed one (or the preliminary one) sends the order to "awaiting approval".
 */
@Service
class OrderWorkService(
    private val orders: RepairOrderRepository,
    private val access: OrderAccess,
    private val journal: OrderJournal,
    private val statuses: OrderStatusService,
    private val catalog: CatalogSnapshots,
    private val clock: Clock,
) {
    @Transactional
    fun diagnosis(id: UUID, change: DiagnosisChange, username: String): OrderView {
        val actor = access.actor(username)
        val order = access.editable(id, actor, change.version)
        order.diagnosis = clean(change.diagnosis)
        journal.record(order, OrderEventType.DIAGNOSIS, actor, actor.name, clock.instant())
        return journal.view(orders.saveAndFlush(order))
    }

    @Transactional
    fun add(id: UUID, form: ItemAdd, username: String): OrderView {
        val actor = access.actor(username)
        val order = access.editable(id, actor, form.version)
        if (order.items.size >= Metadata.Limits.ITEMS_MAX) badRequest(CommonMetadata.Validation.TOO_MANY)
        val position = order.items.maxOfOrNull { it.position + 1 } ?: 0
        val item = newItem(order, form, position)
        order.items.add(item)
        changed(order, item, actor)
        return journal.view(orders.saveAndFlush(order))
    }

    @Transactional
    fun price(id: UUID, itemId: UUID, change: ItemPrice, username: String): OrderView {
        val actor = access.actor(username)
        val order = access.editable(id, actor, change.version)
        val item = item(order, itemId)
        item.priceRub = change.priceRub
        val from = change.fromPrice
        if (from != null) item.fromPrice = from
        if (change.priceRub == null) item.fromPrice = false
        changed(order, item, actor)
        return journal.view(orders.saveAndFlush(order))
    }

    @Transactional
    fun remove(id: UUID, itemId: UUID, version: Long?, username: String): OrderView {
        val actor = access.actor(username)
        val order = access.editable(id, actor, version)
        val item = item(order, itemId)
        order.items.remove(item)
        changed(order, item, actor)
        return journal.view(orders.saveAndFlush(order))
    }

    /** "The customer agrees": the current total becomes the agreed one, with the time and the employee. */
    @Transactional
    fun agree(id: UUID, body: OrderVersion, username: String): OrderView {
        val actor = access.actor(username)
        val order = access.editable(id, actor, body.version)
        val total = order.total()
        if (total <= baseline(order)) conflict(Metadata.Errors.NOTHING_TO_AGREE)
        val now = clock.instant()
        order.agreedRub = total
        order.agreedAt = now
        order.agreedByName = actor.name
        journal.record(order, OrderEventType.AGREED, actor, actor.name, now)
        return journal.view(orders.saveAndFlush(order))
    }

    private fun newItem(order: RepairOrder, form: ItemAdd, position: Int): RepairOrderItem {
        val serviceId = form.serviceId
        if (serviceId == null) {
            val name = clean(form.name) ?: fieldError("name", CommonMetadata.Validation.REQUIRED)
            return RepairOrderItem(order, null, name, null, form.priceRub, position)
        }
        val modelId = order.modelId ?: fieldError("serviceId", Metadata.Errors.SERVICES_NEED_MODEL)
        val frozen = catalog.snapshotById(modelId, listOf(serviceId)).items.single()
        val work = RepairOrderItem(order, serviceId, frozen.serviceName, frozen.priceRub, frozen.priceRub, position)
        work.fromPrice = frozen.fromPrice
        if (form.priceRub != null) {
            work.priceRub = form.priceRub
            work.fromPrice = false
        }
        return work
    }

    /** History record for the work and, if the total grew above the agreed sum, a move to awaiting approval. */
    private fun changed(order: RepairOrder, item: RepairOrderItem, actor: StaffMember) {
        val event = journal.record(order, OrderEventType.ITEMS, actor, actor.name, clock.instant())
        event.comment = item.serviceName
        val waits = order.status == OrderStatus.AWAITING_APPROVAL
        if (!waits && order.status in OrderStatus.WORK && order.total() > baseline(order)) {
            statuses.move(order, OrderStatus.AWAITING_APPROVAL, actor, null)
        }
    }

    /** Sum the customer already accepted: the agreed one, else the preliminary one, else nothing. */
    private fun baseline(order: RepairOrder): Int = order.agreedRub ?: order.preliminaryRub ?: 0

    private fun item(order: RepairOrder, itemId: UUID): RepairOrderItem {
        for (item in order.items) {
            if (item.id == itemId) return item
        }
        notFound(Metadata.Errors.ITEM_NOT_FOUND)
    }
}
