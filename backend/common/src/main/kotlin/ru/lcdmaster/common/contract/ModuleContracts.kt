package ru.lcdmaster.common.contract

import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.dto.PriceSnapshot

/** Implemented by the catalog module, used by the requests module. */
interface CatalogSnapshots {
    /** Visible model by slug and the selected visible services with current prices. */
    fun snapshot(modelSlug: String, serviceIds: List<Long>): PriceSnapshot
}

/** Implemented by modules that reference repair services; a used service cannot be deleted. */
fun interface ServiceUsage {
    fun isServiceUsed(serviceId: Long): Boolean
}

/** Employee as other modules see it: for history records and the master of an order. */
data class StaffMember(val id: Long, val username: String, val name: String, val roles: Set<StaffRole>)

/** Implemented by the identity module. */
interface StaffDirectory {
    /** Active employee by login, or null. */
    fun byUsername(username: String): StaffMember?

    /** Active employee by id, or null. */
    fun byId(id: Long): StaffMember?
}
