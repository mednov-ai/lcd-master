package ru.lcdmaster.catalog.service

import org.springframework.stereotype.Component
import ru.lcdmaster.catalog.Metadata
import ru.lcdmaster.catalog.dto.SheetChange
import ru.lcdmaster.catalog.dto.SheetError
import ru.lcdmaster.catalog.dto.SheetFavorites
import ru.lcdmaster.catalog.dto.SheetField
import ru.lcdmaster.catalog.dto.SheetNewModel
import ru.lcdmaster.catalog.dto.SheetReport
import ru.lcdmaster.catalog.entity.Brand
import ru.lcdmaster.catalog.entity.DeviceModel
import ru.lcdmaster.catalog.entity.ModelPrice
import ru.lcdmaster.catalog.entity.RepairService

/** One cell to write: what the file wants over what is stored now ([current] is null for a new price row). */
class CellPlan(val service: RepairService, val current: ModelPrice?, val cell: PriceCell)

/** A model of the file: [existing] is null when apply has to create it (and its brand, if that is new too). */
class ModelPlan(val source: SheetModel, val existing: DeviceModel?, val brand: Brand?, val cells: List<CellPlan>) {
    val brandName: String get() = brand?.name ?: source.brand
    val fullName: String get() = "$brandName ${existing?.name ?: source.name}"
}

/** A "most repaired" entry: a model of the catalog or one the file creates. */
class FavoriteTarget(val existing: DeviceModel?, val created: ModelPlan?, val name: String)

class SheetPlan(val report: SheetReport, val models: List<ModelPlan>, val favorites: List<FavoriteTarget>?)

private val WHITESPACE = Regex("\\s+")
private val NOT_DIGITS = Regex("\\D")

/** Compares a read file with the catalog: the report for the administrator and the writes for apply. */
@Component
class PriceSheetPlanner(private val catalogs: PriceSheetCatalogs) {
    fun plan(catalog: PriceSheetCatalog, parsed: ParsedSheet): SheetPlan {
        val errors = parsed.errors.toMutableList()
        val changes = mutableListOf<SheetChange>()
        val newModels = mutableListOf<SheetNewModel>()
        val plans = mutableListOf<ModelPlan>()
        for (source in parsed.models.values) {
            val plan = planModel(catalog, source, errors) ?: continue
            if (plan.existing == null) {
                val similar = similar(catalog, plan.brand, source.name)
                newModels.add(SheetNewModel(plan.brandName, source.name, source.type, plan.brand == null, similar))
            } else {
                record(plan, changes)
            }
            plans.add(plan)
        }
        val favorites = favorites(catalog, parsed, plans, errors)
        val cleared = changes.filter { it.field == SheetField.PRICE && it.after == null }
        val report = SheetReport(
            revision = catalog.revision,
            changes = changes.filter { it !in cleared },
            cleared = cleared,
            newModels = newModels,
            favorites = favoritesChange(catalog, favorites),
            errors = errors,
        )
        return SheetPlan(report, plans, favorites)
    }

    /** Finds the model in the catalog; a name the catalog has for another device type is an error. */
    private fun planModel(catalog: PriceSheetCatalog, source: SheetModel, errors: MutableList<SheetError>): ModelPlan? {
        // A model whose every row was refused has no place: its errors are already reported.
        if (source.pricesAt == null && source.durationsAt == null) return null
        val brand = catalog.brandByName(source.brand)
        val existing = if (brand == null) null else catalog.model(brand, source.name)
        if (existing != null && existing.deviceType != source.type) {
            val place = source.pricesAt ?: source.durationsAt!!
            val column = catalogs.text(Metadata.Sheet.MODELS)
            val message = catalogs.text(Metadata.Errors.SHEET_MODEL_OTHER_TYPE, source.name)
            errors.add(SheetError(place.sheet, place.row, column, message))
            return null
        }
        return ModelPlan(source, existing, brand, cells(catalog, source, existing))
    }

    /**
     * Cells the file changes. A service the file does not mention keeps its price and time.
     */
    private fun cells(catalog: PriceSheetCatalog, source: SheetModel, existing: DeviceModel?): List<CellPlan> {
        val out = mutableListOf<CellPlan>()
        for (service in LinkedHashSet(source.prices.keys + source.durations.keys)) {
            val current = if (existing == null) null else catalog.price(existing, service)
            val oldPrice = storedPrice(current)
            val oldDuration = current?.durationMinutes
            val price = if (service in source.prices) source.prices[service] else oldPrice
            val duration = if (service in source.durations) source.durations[service] else oldDuration
            if (price == oldPrice && duration == oldDuration) continue
            val cell = PriceCell(price?.rub, price?.from ?: false, duration, current?.version)
            out.add(CellPlan(service, current, cell))
        }
        return out
    }

    private fun storedPrice(current: ModelPrice?): SheetPrice? {
        val rub = current?.priceRub ?: return null
        return SheetPrice(rub, current.fromPrice)
    }

    private fun record(plan: ModelPlan, changes: MutableList<SheetChange>) {
        val model = plan.existing!!
        for (cell in plan.cells) {
            val current = cell.current
            val target = cell.cell
            val before = storedPrice(current)
            val after = if (target.priceRub == null) null else SheetPrice(target.priceRub, target.from)
            if (before != after) {
                val brand = model.brand.name
                changes.add(
                    SheetChange(
                        brand, model.name, cell.service.name, SheetField.PRICE,
                        before?.rub?.toString(), after?.rub?.toString(),
                        beforeFrom = before?.from ?: false, afterFrom = after?.from ?: false,
                    ),
                )
            }
            val duration = target.durationMinutes
            addChange(changes, model, cell.service, SheetField.DURATION, current?.durationMinutes, duration)
        }
    }

    private fun addChange(
        changes: MutableList<SheetChange>,
        model: DeviceModel,
        service: RepairService,
        field: SheetField,
        before: Any?,
        after: Any?,
    ) {
        if (before == after) return
        val brand = model.brand.name
        changes.add(SheetChange(brand, model.name, service.name, field, before?.toString(), after?.toString()))
    }

    /** An existing model of the same brand the new name may be a typo of: same digits, at most two letters apart. */
    private fun similar(catalog: PriceSheetCatalog, brand: Brand?, name: String): String? {
        if (brand == null) return null
        val wanted = compact(name)
        var best: DeviceModel? = null
        var bestDistance = Metadata.Sheet.SIMILAR_DISTANCE + 1
        for (model in catalog.models) {
            val candidate = compact(model.name)
            val sameDigits = candidate.replace(NOT_DIGITS, "") == wanted.replace(NOT_DIGITS, "")
            if (model.brand.id != brand.id || !sameDigits) continue
            val distance = distance(candidate, wanted)
            if (distance < bestDistance) {
                best = model
                bestDistance = distance
            }
        }
        return best?.name
    }

    private fun compact(name: String): String = name.lowercase().replace(WHITESPACE, "")

    private fun favorites(
        catalog: PriceSheetCatalog,
        parsed: ParsedSheet,
        plans: List<ModelPlan>,
        errors: MutableList<SheetError>,
    ): List<FavoriteTarget>? {
        val list = parsed.favorites ?: return null
        val title = catalogs.text(Metadata.Sheet.FAVORITES)
        val byName = HashMap<String, FavoriteTarget>()
        for (model in catalog.models) byName[sheetKey(model.fullName)] = FavoriteTarget(model, null, model.fullName)
        for (plan in plans) {
            val target = FavoriteTarget(null, plan, plan.fullName)
            if (plan.existing == null) byName.putIfAbsent(sheetKey(plan.fullName), target)
        }
        val targets = mutableListOf<FavoriteTarget>()
        val seen = mutableSetOf<String>()
        for (favorite in list) {
            val key = sheetKey(favorite.name)
            val target = byName[key]
            val code = if (target == null) {
                Metadata.Errors.SHEET_FAVORITE_UNKNOWN
            } else if (!seen.add(key)) {
                Metadata.Errors.SHEET_FAVORITE_TWICE
            } else {
                targets.add(target)
                null
            }
            if (code != null) errors.add(SheetError(title, favorite.row, null, catalogs.text(code, favorite.name)))
        }
        if (targets.size > Metadata.Favorites.MAX) {
            val message = catalogs.text(Metadata.Errors.FAVORITES_LIMIT, Metadata.Favorites.MAX)
            errors.add(SheetError(title, null, null, message))
        }
        return targets
    }

    private fun favoritesChange(catalog: PriceSheetCatalog, targets: List<FavoriteTarget>?): SheetFavorites? {
        if (targets == null) return null
        val before = catalog.favorites.map { it.model.fullName }
        val after = targets.map { it.name }
        if (before.map { sheetKey(it) } == after.map { sheetKey(it) }) return null
        return SheetFavorites(before, after)
    }
}

/** Levenshtein distance: how many letters to add, remove or replace to turn [a] into [b]. */
fun distance(a: String, b: String): Int {
    var previous = IntArray(b.length + 1) { it }
    for (i in 1..a.length) {
        val current = IntArray(b.length + 1)
        current[0] = i
        for (j in 1..b.length) {
            val replace = previous[j - 1] + if (a[i - 1] == b[j - 1]) 0 else 1
            current[j] = minOf(previous[j] + 1, current[j - 1] + 1, replace)
        }
        previous = current
    }
    return previous[b.length]
}
