package ru.lcdmaster.common.contract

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
