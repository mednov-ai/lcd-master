package ru.lcdmaster.orders.service

import java.time.Clock
import java.util.UUID
import org.springframework.context.support.DefaultMessageSourceResolvable
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.contract.StaffDirectory
import ru.lcdmaster.common.contract.StaffMember
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.common.error.conflict
import ru.lcdmaster.common.error.forbidden
import ru.lcdmaster.common.error.notFound
import ru.lcdmaster.common.error.stale
import ru.lcdmaster.orders.Metadata
import ru.lcdmaster.orders.dto.OrderView
import ru.lcdmaster.orders.dto.StatusChange
import ru.lcdmaster.orders.entity.OrderEventType
import ru.lcdmaster.orders.entity.OrderStatus
import ru.lcdmaster.orders.repo.RepairOrderRepository
import ru.lcdmaster.common.Metadata as CommonMetadata

/** Manual status changes (specs/repair-orders, "Repair statuses"; specs/staff-roles for masters). */
@Service
class OrderStatusService(
    private val orders: RepairOrderRepository,
    private val journal: OrderJournal,
    private val staff: StaffDirectory,
    private val clock: Clock,
) {
    @Transactional
    fun change(id: UUID, change: StatusChange, username: String): OrderView {
        val actor = staff.byUsername(username) ?: forbidden(CommonMetadata.Errors.ACCESS_DENIED)
        val order = orders.findWithDetailsById(id) ?: notFound(Metadata.Errors.NOT_FOUND)
        val target = change.status!!
        if (change.version != null && change.version != order.version) stale()
        if (order.status.closed) conflict(Metadata.Errors.ISSUED_READ_ONLY)
        if (onlyMaster(actor) && target !in OrderStatus.MASTER_TARGETS) {
            forbidden(Metadata.Errors.STATUS_MASTER, name(target))
        }
        if (!order.status.canMoveTo(target)) {
            conflict(Metadata.Errors.STATUS_TRANSITION, name(order.status), name(target))
        }
        if (target.closed) conflict(Metadata.Errors.ISSUE_ACTION)

        val now = clock.instant()
        val event = journal.record(order, OrderEventType.STATUS, actor, actor.name, now)
        event.statusFrom = order.status
        event.statusTo = target
        event.comment = clean(change.comment)
        order.status = target
        order.statusChangedAt = now
        return journal.view(orders.saveAndFlush(order))
    }

    /** A master without the seller or admin role sets only the statuses of the repair itself. */
    private fun onlyMaster(actor: StaffMember): Boolean =
        StaffRole.ADMIN !in actor.roles && StaffRole.SELLER !in actor.roles

    /** Status name for the message text, resolved from messages.properties. */
    private fun name(status: OrderStatus) = DefaultMessageSourceResolvable(Metadata.Status.NAME_PREFIX + status.name)

    private fun clean(value: String?): String? {
        val trimmed = value?.trim()
        if (trimmed.isNullOrEmpty()) return null
        return trimmed
    }
}
