package ru.lcdmaster.common.contract

import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.dto.OrderCard
import ru.lcdmaster.dto.PriceSnapshot
import ru.lcdmaster.dto.RequestDraft
import java.util.UUID

/** Implemented by the catalog module, used by the requests module. */
interface CatalogSnapshots {
    /** Visible model by slug and the selected visible services with current prices. */
    fun snapshot(modelSlug: String, serviceIds: List<UUID>): PriceSnapshot

    /** Model by id, hidden ones included (staff accept any device), and the selected visible services. */
    fun snapshotById(modelId: UUID, serviceIds: List<UUID>): PriceSnapshot
}

/** Implemented by modules that reference repair services; a used service cannot be deleted. */
fun interface ServiceUsage {
    fun isServiceUsed(serviceId: UUID): Boolean
}

/** Employee as other modules see it: for history records and the master of an order. */
data class StaffMember(val id: UUID, val username: String, val name: String, val roles: Set<StaffRole>)

/** Implemented by the identity module. */
interface StaffDirectory {
    /** Active employee by login, or null. */
    fun byUsername(username: String): StaffMember?

    /** Active employee by id, or null. */
    fun byId(id: UUID): StaffMember?

    /** Active employees with the role, by name: masters to assign to an order. */
    fun withRole(role: StaffRole): List<StaffMember>
}

/** Implemented by the requests module: an order made from a request closes it. */
interface RepairRequests {
    /** Request without an order yet; an unknown request or one already taken is an error. */
    fun draft(requestId: UUID): RequestDraft

    /**
     * Links the order [orderNumber] to an open request, marks the request done and writes it into the request
     * history in the name of [staffName]; a closed request is an error. [staffId] answers the request if nobody has.
     */
    fun linkOrder(requestId: UUID, orderId: UUID, orderNumber: String, staffId: UUID?, staffName: String)

    /**
     * Takes a new request into work from a staff channel on behalf of the account [staffId] named [staffName].
     * False when it is no longer new; a concurrent take of the same request fails on its version.
     */
    fun take(requestId: UUID, staffId: UUID, staffName: String): Boolean

    /** Account name of whoever took the request, or null. */
    fun takenBy(requestId: UUID): String?
}

/** Implemented by the orders module: names of service points for other modules (a visit in a request). */
fun interface ServicePoints {
    /** Name of the point, or null for an unknown one. */
    fun name(pointId: UUID): String?
}

/** Implemented by the orders module: order cards for customer channels (the bot), no personal data. */
interface CustomerOrders {
    /** Card by a valid tracking code, or null for an unknown code or an order whose tracking has expired. */
    fun byCode(code: String): OrderCard?

    /** Orders by the confirmed [phone] and by the opened [codes]: unfinished first, then the newest. */
    fun forCustomer(phone: String?, codes: List<String>): List<OrderCard>
}
