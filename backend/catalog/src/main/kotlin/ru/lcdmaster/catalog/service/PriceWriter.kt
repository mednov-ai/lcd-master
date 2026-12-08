package ru.lcdmaster.catalog.service

import org.springframework.stereotype.Component
import ru.lcdmaster.catalog.entity.DeviceModel
import ru.lcdmaster.catalog.entity.ModelPrice
import ru.lcdmaster.catalog.entity.RepairService
import ru.lcdmaster.catalog.repo.ModelPriceRepository
import ru.lcdmaster.common.error.stale

/**
 * One cell of the price table as an editor wants it to be.
 * [version] is what the editor saw: null when the cell had no price row yet.
 */
data class PriceCell(val priceRub: Int?, val fromPrice: Boolean, val durationMinutes: Int?, val version: Long?) {
    /** "From" means nothing without a price, so an empty price drops the mark. */
    val from: Boolean get() = fromPrice && priceRub != null
}

/**
 * The single place that writes model prices: the model page, the brand grid and the price sheet
 * all go through it, so they share the protection against someone else's change.
 */
@Component
class PriceWriter(private val prices: ModelPriceRepository) {
    /** Writes [cell] over [current] (the stored row, or null); a version that does not match is refused. */
    fun write(model: DeviceModel, service: RepairService, current: ModelPrice?, cell: PriceCell) {
        if (current == null) {
            add(model, service, cell)
            return
        }
        if (cell.version != current.version) stale()
        val same = current.priceRub == cell.priceRub && current.fromPrice == cell.from
        if (same && current.durationMinutes == cell.durationMinutes) return
        current.priceRub = cell.priceRub
        current.fromPrice = cell.from
        current.durationMinutes = cell.durationMinutes
    }

    fun flush() = prices.flush()

    private fun add(model: DeviceModel, service: RepairService, cell: PriceCell) {
        if (cell.version != null) stale()
        if (cell.priceRub == null && cell.durationMinutes == null) return
        prices.save(ModelPrice(model, service, cell.priceRub, cell.from, cell.durationMinutes))
    }
}
