package ru.lcdmaster.catalog.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.catalog.Metadata
import ru.lcdmaster.catalog.dto.BrandPriceGrid
import ru.lcdmaster.catalog.dto.GridCell
import ru.lcdmaster.catalog.dto.GridModel
import ru.lcdmaster.catalog.dto.GridService
import ru.lcdmaster.catalog.dto.GridUpdate
import ru.lcdmaster.catalog.dto.PriceGridGroup
import ru.lcdmaster.catalog.entity.DeviceModel
import ru.lcdmaster.catalog.entity.ModelPrice
import ru.lcdmaster.catalog.entity.RepairService
import ru.lcdmaster.catalog.repo.BrandRepository
import ru.lcdmaster.catalog.repo.DeviceModelRepository
import ru.lcdmaster.catalog.repo.ModelPriceRepository
import ru.lcdmaster.catalog.repo.RepairServiceRepository
import ru.lcdmaster.common.error.fieldError
import ru.lcdmaster.common.error.notFound
import java.util.UUID

/** Prices of every model of a brand on one screen (specs/catalog-admin, "Brand price grid"). */
@Service
@Transactional
class BrandPriceService(
    private val brands: BrandRepository,
    private val models: DeviceModelRepository,
    private val services: RepairServiceRepository,
    private val prices: ModelPriceRepository,
    private val writer: PriceWriter,
) {
    @Transactional(readOnly = true)
    fun grid(brandId: UUID): BrandPriceGrid {
        val brand = brands.findById(brandId).orElse(null) ?: notFound(Metadata.Errors.BRAND_NOT_FOUND)
        val brandModels = models.findAllByBrandIdOrderBySortAscNameAsc(brandId)
        val types = brandModels.map { it.deviceType }.distinct()
        val visible = services.findAllByDeviceTypeInOrderBySortAscNameAsc(types).filter { it.visible }
        val stored = storedPrices(brandModels)
        val groups = types.map { type ->
            val columns = visible.filter { it.deviceType == type }
            val rows = brandModels.filter { it.deviceType == type }.map { model -> row(model, columns, stored) }
            PriceGridGroup(type, columns.map { GridService(it.id!!, it.name) }, rows)
        }
        return BrandPriceGrid(brand.id!!, brand.name, groups.sortedBy { it.deviceType.ordinal })
    }

    /** Saves all changed cells at once: one stale cell, a foreign model or service, and nothing is saved. */
    fun save(brandId: UUID, update: GridUpdate): BrandPriceGrid {
        if (!brands.existsById(brandId)) notFound(Metadata.Errors.BRAND_NOT_FOUND)
        val brandModels = models.findAllByBrandIdOrderBySortAscNameAsc(brandId).associateBy { it.id!! }
        val types = brandModels.values.map { it.deviceType }.distinct()
        val allServices = services.findAllByDeviceTypeInOrderBySortAscNameAsc(types).associateBy { it.id!! }
        val stored = storedPrices(brandModels.values)
        val seen = mutableSetOf<Pair<UUID, UUID>>()
        for ((index, cell) in update.cells!!.withIndex()) {
            val model = brandModels[cell.modelId!!]
                ?: fieldError("cells[$index].modelId", Metadata.Errors.GRID_MODEL_OTHER_BRAND)
            val service = allServices[cell.serviceId!!]
            if (service == null || service.deviceType != model.deviceType) {
                fieldError("cells[$index].serviceId", Metadata.Errors.GRID_SERVICE_OTHER_TYPE)
            }
            if (!seen.add(model.id!! to service.id!!)) {
                fieldError("cells[$index].serviceId", Metadata.Errors.GRID_DUPLICATE_CELL)
            }
            val current = stored[model.id!! to service.id!!]
            val target = PriceCell(cell.priceRub, cell.fromPrice!!, current?.durationMinutes, cell.version)
            writer.write(model, service, current, target)
        }
        writer.flush()
        return grid(brandId)
    }

    private fun storedPrices(brandModels: Collection<DeviceModel>): Map<Pair<UUID, UUID>, ModelPrice> {
        if (brandModels.isEmpty()) return emptyMap()
        val ids = brandModels.map { it.id!! }
        return prices.findAllByModelIdIn(ids).associateBy { it.model.id!! to it.service.id!! }
    }

    private fun row(
        model: DeviceModel,
        columns: List<RepairService>,
        stored: Map<Pair<UUID, UUID>, ModelPrice>,
    ): GridModel {
        val cells = columns.map { service ->
            val price = stored[model.id!! to service.id!!]
            GridCell(service.id!!, price?.priceRub, price?.fromPrice ?: false, price?.version)
        }
        return GridModel(model.id!!, model.name, model.visible, cells)
    }
}
