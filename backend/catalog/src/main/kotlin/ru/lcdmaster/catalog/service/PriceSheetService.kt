package ru.lcdmaster.catalog.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.catalog.Metadata
import ru.lcdmaster.catalog.dto.SheetApplied
import ru.lcdmaster.catalog.dto.SheetReport
import ru.lcdmaster.catalog.entity.Brand
import ru.lcdmaster.catalog.entity.DeviceModel
import ru.lcdmaster.catalog.repo.BrandRepository
import ru.lcdmaster.catalog.repo.DeviceModelRepository
import ru.lcdmaster.common.error.badRequest
import ru.lcdmaster.common.error.stale
import java.util.UUID

/**
 * The price sheet (specs/price-sheet): download, check an edited file, apply it.
 * The file is not kept between check and apply: the administrator sends it again with the report's revision.
 */
@Service
@Transactional
class PriceSheetService(
    private val catalogs: PriceSheetCatalogs,
    private val export: PriceSheetExport,
    private val reader: PriceSheetReader,
    private val planner: PriceSheetPlanner,
    private val writer: PriceWriter,
    private val brands: BrandRepository,
    private val models: DeviceModelRepository,
    private val admin: CatalogAdminService,
    private val searchWords: SearchWordService,
) {
    @Transactional(readOnly = true)
    fun download(): ByteArray = export.write(catalogs.load())

    /** What the file would change; nothing is written. */
    @Transactional(readOnly = true)
    fun check(bytes: ByteArray): SheetReport {
        val catalog = catalogs.load()
        return planner.plan(catalog, reader.read(bytes, catalog)).report
    }

    /**
     * Applies the file all at once. A catalog changed since the check (another upload, the grid, the model page)
     * refuses it as stale; a file with errors is refused too. Models and brands the file does not name stay.
     */
    fun apply(bytes: ByteArray, revision: String): SheetApplied {
        val catalog = catalogs.load()
        if (catalog.revision != revision) stale()
        val plan = planner.plan(catalog, reader.read(bytes, catalog))
        if (plan.report.errors.isNotEmpty()) badRequest(Metadata.Errors.SHEET_HAS_ERRORS)
        val created = HashMap<ModelPlan, DeviceModel>()
        val newBrands = HashMap<String, Brand>()
        var cells = 0
        for (model in plan.models) {
            var target = model.existing
            if (target == null) {
                target = create(model, catalog, newBrands)
                created[model] = target
            }
            for (cell in model.cells) {
                writer.write(target, cell.service, cell.current, cell.cell)
                cells++
            }
        }
        writer.flush()
        val favoritesChanged = plan.report.favorites != null
        if (favoritesChanged) admin.saveFavorites(favoriteIds(plan.favorites!!, created))
        return SheetApplied(cells, created.size, favoritesChanged)
    }

    /** A model the catalog does not have: visible, of its sheet's device type, under its brand (created if new). */
    private fun create(plan: ModelPlan, catalog: PriceSheetCatalog, newBrands: MutableMap<String, Brand>): DeviceModel {
        val source = plan.source
        var brand = catalog.brandByName(source.brand)
        if (brand == null) {
            brand = newBrands.getOrPut(sheetKey(source.brand)) { brands.save(Brand(source.brand.trim())) }
        }
        val model = DeviceModel(brand, source.type, source.name.trim(), "")
        model.slug = uniqueSlug(models, model, brand.name, model.name)
        searchWords.refresh(searchNames(model))
        return models.save(model)
    }

    private fun favoriteIds(targets: List<FavoriteTarget>, created: Map<ModelPlan, DeviceModel>): List<UUID> {
        val ids = mutableListOf<UUID>()
        for (target in targets) {
            val model = target.existing ?: created.getValue(target.created!!)
            ids.add(model.id!!)
        }
        return ids
    }
}
