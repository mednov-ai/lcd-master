package ru.lcdmaster.orders.service

import java.time.Clock
import java.util.UUID
import org.springframework.context.support.DefaultMessageSourceResolvable
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.contract.StaffMember
import ru.lcdmaster.common.error.conflict
import ru.lcdmaster.common.error.forbidden
import ru.lcdmaster.orders.Metadata
import ru.lcdmaster.orders.dto.OrderView
import ru.lcdmaster.orders.dto.OrderStatusChange
import ru.lcdmaster.orders.entity.OrderEventType
import ru.lcdmaster.orders.entity.OrderStatus
import ru.lcdmaster.orders.entity.RepairOrder
import ru.lcdmaster.orders.repo.RepairOrderRepository

/** Manual status changes (specs/repair-orders, "Repair statuses"; specs/staff-roles for masters). */
@Service
class OrderStatusService(
    private val orders: RepairOrderRepository,
    private val access: OrderAccess,
    private val journal: OrderJournal,
    private val cards: OrderCards,
    private val clock: Clock,
) {
    @Transactional
    fun change(id: UUID, change: OrderStatusChange, username: String): OrderView {
        val actor = access.actor(username)
        val order = access.editable(id, actor, change.version)
        val target = change.status!!
        if (OrderAccess.onlyMaster(actor) && target !in OrderStatus.MASTER_TARGETS) {
            forbidden(Metadata.Errors.STATUS_MASTER, name(target))
        }
        if (!order.status.canMoveTo(target)) {
            conflict(Metadata.Errors.STATUS_TRANSITION, name(order.status), name(target))
        }
        if (target.closed) conflict(Metadata.Errors.ISSUE_ACTION)
        move(order, target, actor, clean(change.comment))
        return journal.view(orders.saveAndFlush(order))
    }

    /** Sets the status and writes it to the history; also used when the total grows and approval is needed. */
    fun move(order: RepairOrder, target: OrderStatus, actor: StaffMember, comment: String?) {
        val now = clock.instant()
        val event = journal.record(order, OrderEventType.STATUS, actor, actor.name, now)
        event.statusFrom = order.status
        event.statusTo = target
        event.comment = comment
        order.status = target
        order.statusChangedAt = now
        cards.announce(order)
    }

    /** Status name for the message text, resolved from messages.properties. */
    private fun name(status: OrderStatus) = DefaultMessageSourceResolvable(Metadata.Status.NAME_PREFIX + status.name)
}
