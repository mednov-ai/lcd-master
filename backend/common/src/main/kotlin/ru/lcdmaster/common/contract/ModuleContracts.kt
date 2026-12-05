package ru.lcdmaster.common.contract

import ru.lcdmaster.common.entity.StaffRole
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

    /** Links the order to the request and marks the request done. */
    fun linkOrder(requestId: UUID, orderId: UUID)
}

/** Customer of the Telegram mini app, proved by signed launch data; the security principal of the mini-app API. */
data class TelegramClient(val userId: Long)

/** Implemented by the telegram module: what the mini app knows about its user. */
interface TelegramCustomers {
    /** Phone that Telegram confirmed for this user (a contact of his own), or null. */
    fun verifiedPhone(userId: Long): String?

    /** Tracking codes of orders the user opened by a receipt link or QR code, newest first. */
    fun openedCodes(userId: Long): List<String>

    /** Keeps an order opened by its code in the user's list. */
    fun rememberCode(userId: Long, code: String)
}
