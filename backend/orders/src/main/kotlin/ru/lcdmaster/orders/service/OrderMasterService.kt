package ru.lcdmaster.orders.service

import java.time.Clock
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.contract.StaffDirectory
import ru.lcdmaster.common.contract.StaffMember
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.common.error.conflict
import ru.lcdmaster.common.error.fieldError
import ru.lcdmaster.common.error.forbidden
import ru.lcdmaster.orders.Metadata
import ru.lcdmaster.orders.dto.MasterChange
import ru.lcdmaster.orders.dto.OrderMaster
import ru.lcdmaster.orders.dto.OrderView
import ru.lcdmaster.orders.entity.OrderEventType
import ru.lcdmaster.orders.entity.RepairOrder
import ru.lcdmaster.orders.repo.RepairOrderRepository
import ru.lcdmaster.common.Metadata as CommonMetadata

/** Master of an order (specs/repair-orders, "Order master"): at most one; a master takes a free order himself. */
@Service
class OrderMasterService(
    private val orders: RepairOrderRepository,
    private val access: OrderAccess,
    private val journal: OrderJournal,
    private val staff: StaffDirectory,
    private val clock: Clock,
) {
    @Transactional(readOnly = true)
    fun masters(): List<OrderMaster> = staff.withRole(StaffRole.MASTER).map { OrderMaster(it.id, it.name) }

    /** "Take it": a free order goes to the master; two masters at once give a version conflict. */
    @Transactional
    fun take(id: UUID, version: Long?, username: String): OrderView {
        val actor = access.actor(username)
        if (StaffRole.MASTER !in actor.roles) forbidden(CommonMetadata.Errors.ACCESS_DENIED)
        val order = access.editable(id, actor, version)
        if (order.masterId == actor.id) return journal.view(order)
        if (order.masterId != null) conflict(Metadata.Errors.MASTER_TAKEN)
        assign(order, actor, actor)
        return journal.view(orders.saveAndFlush(order))
    }

    /** A seller or an administrator assigns, changes or removes the master. */
    @Transactional
    fun change(id: UUID, change: MasterChange, username: String): OrderView {
        val actor = access.actor(username)
        val order = access.editable(id, actor, change.version)
        val masterId = change.masterId
        var master: StaffMember? = null
        if (masterId != null) {
            master = staff.byId(masterId)
            if (master == null || StaffRole.MASTER !in master.roles) {
                fieldError("masterId", Metadata.Errors.MASTER_NOT_FOUND)
            }
        }
        if (order.masterId == masterId) return journal.view(order)
        assign(order, master, actor)
        return journal.view(orders.saveAndFlush(order))
    }

    private fun assign(order: RepairOrder, master: StaffMember?, actor: StaffMember) {
        order.masterId = master?.id
        order.masterName = master?.name
        val event = journal.record(order, OrderEventType.MASTER, actor, actor.name, clock.instant())
        event.comment = master?.name
    }
}
