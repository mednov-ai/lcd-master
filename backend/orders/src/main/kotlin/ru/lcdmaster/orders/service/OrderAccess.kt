package ru.lcdmaster.orders.service

import java.util.UUID
import org.springframework.stereotype.Component
import ru.lcdmaster.common.contract.StaffDirectory
import ru.lcdmaster.common.contract.StaffMember
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.common.error.conflict
import ru.lcdmaster.common.error.forbidden
import ru.lcdmaster.common.error.notFound
import ru.lcdmaster.common.error.stale
import ru.lcdmaster.orders.Metadata
import ru.lcdmaster.orders.entity.RepairOrder
import ru.lcdmaster.orders.repo.RepairOrderRepository
import ru.lcdmaster.common.Metadata as CommonMetadata

/** Finds the employee and the order and checks that the employee may work with it (specs/staff-roles). */
@Component
class OrderAccess(private val orders: RepairOrderRepository, private val staff: StaffDirectory) {
    fun actor(username: String): StaffMember =
        staff.byUsername(username) ?: forbidden(CommonMetadata.Errors.ACCESS_DENIED)

    /** The filter as this employee may use it: a master without other roles sees his orders and free ones. */
    fun scoped(filter: OrderFilter, actor: StaffMember): OrderFilter {
        if (onlyMaster(actor)) return filter.copy(onlyFor = actor.id)
        return filter
    }

    /** Order the employee may see: a master without other roles sees his own orders and orders without a master. */
    fun visible(id: UUID, actor: StaffMember): RepairOrder {
        val order = orders.findWithDetailsById(id) ?: notFound(Metadata.Errors.NOT_FOUND)
        val foreign = order.masterId != null && order.masterId != actor.id
        if (onlyMaster(actor) && foreign) forbidden(Metadata.Errors.NOT_YOUR_ORDER)
        return order
    }

    /** Order the employee may change: visible, not issued, and not changed since the employee saw it. */
    fun editable(id: UUID, actor: StaffMember, version: Long?): RepairOrder {
        val order = visible(id, actor)
        if (version != null && version != order.version) stale()
        if (order.status.closed) conflict(Metadata.Errors.ISSUED_READ_ONLY)
        return order
    }

    companion object {
        /** A master without the seller or admin role: sees only his work and sets only repair statuses. */
        fun onlyMaster(actor: StaffMember): Boolean =
            StaffRole.ADMIN !in actor.roles && StaffRole.SELLER !in actor.roles

        fun isMaster(actor: StaffMember): Boolean = StaffRole.MASTER in actor.roles
    }
}
