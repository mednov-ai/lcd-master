package ru.lcdmaster.catalog.service

import org.apache.poi.ss.usermodel.Row
import org.apache.poi.ss.usermodel.Sheet
import org.springframework.stereotype.Component
import ru.lcdmaster.catalog.Metadata
import ru.lcdmaster.catalog.dto.SheetError
import ru.lcdmaster.catalog.entity.RepairService

/** Columns of a price or time sheet found in its first row. */
class SheetColumns(val brand: Int, val models: Int, val services: Map<Int, RepairService>)

/** Reads one sheet of prices or repair times into [ParsedSheet.models]; bad cells and rows become errors. */
@Component
class SheetTableReader(private val catalogs: PriceSheetCatalogs) {
    fun read(sheet: Sheet, kind: SheetKind, catalog: PriceSheetCatalog, parsed: ParsedSheet) {
        val columns = columns(sheet, kind, catalog, parsed) ?: return
        for (index in 1..sheet.lastRowNum) {
            val row = sheet.getRow(index)
            if (row != null) readRow(sheet.sheetName, row, kind, columns, parsed)
        }
    }

    private fun columns(sheet: Sheet, kind: SheetKind, catalog: PriceSheetCatalog, parsed: ParsedSheet): SheetColumns? {
        val brandKey = sheetKey(catalogs.text(Metadata.Sheet.BRAND))
        val modelsKey = sheetKey(catalogs.text(Metadata.Sheet.MODELS))
        // Files downloaded before the demo mark was dropped still have its column: it is skipped.
        val legacyKey = sheetKey(catalogs.text(Metadata.Sheet.LEGACY_DEMO_COLUMN))
        val found = HashMap<String, Int>()
        val services = LinkedHashMap<Int, RepairService>()
        for (cell in sheet.getRow(0) ?: emptyList()) {
            val title = cellText(cell)
            val key = sheetKey(title)
            if (key == brandKey || key == modelsKey) {
                found.putIfAbsent(key, cell.columnIndex)
            } else if (key.isNotEmpty() && key != legacyKey) {
                addService(sheet.sheetName, title, cell.columnIndex, catalog.servicesOf(kind.type), services, parsed)
            }
        }
        val brand = found[brandKey]
        val models = found[modelsKey]
        if (brand == null) parsed.errors.add(missingColumn(sheet.sheetName, Metadata.Sheet.BRAND))
        if (models == null) parsed.errors.add(missingColumn(sheet.sheetName, Metadata.Sheet.MODELS))
        if (brand == null || models == null) return null
        return SheetColumns(brand, models, services)
    }

    private fun missingColumn(sheet: String, title: String) =
        error(sheet, 1, null, Metadata.Errors.SHEET_COLUMN_MISSING, catalogs.text(title))

    private fun addService(
        sheet: String,
        title: String,
        column: Int,
        known: List<RepairService>,
        services: MutableMap<Int, RepairService>,
        parsed: ParsedSheet,
    ) {
        val service = known.firstOrNull { sheetKey(it.name) == sheetKey(title) }
        if (service == null) {
            parsed.errors.add(error(sheet, 1, title, Metadata.Errors.SHEET_UNKNOWN_SERVICE))
        } else if (service in services.values) {
            parsed.errors.add(error(sheet, 1, title, Metadata.Errors.SHEET_COLUMN_TWICE))
        } else {
            services[column] = service
        }
    }

    private fun readRow(title: String, row: Row, kind: SheetKind, columns: SheetColumns, parsed: ParsedSheet) {
        val line = row.rowNum + 1
        val brand = cellText(row.getCell(columns.brand))
        val namesText = cellText(row.getCell(columns.models))
        // A row without names is empty or a note: it changes nothing.
        if (brand.isEmpty() && namesText.isEmpty()) return
        val names = namesText.split(Metadata.Sheet.NAME_SEPARATOR).map { it.trim() }.filter { it.isNotEmpty() }
        val modelsTitle = catalogs.text(Metadata.Sheet.MODELS)
        if (names.isEmpty()) parsed.errors.add(error(title, line, modelsTitle, Metadata.Errors.SHEET_MODELS_MISSING))
        if (!brandIsFine(title, line, brand, parsed)) return
        val values = SheetModel(brand, "", kind.type)
        readValues(title, row, kind, columns, values, parsed)
        for (name in names) {
            if (name.length > Metadata.Limits.MODEL_NAME_MAX) {
                parsed.errors.add(tooLong(title, line, modelsTitle, name, Metadata.Limits.MODEL_NAME_MAX))
            } else {
                addModel(SheetPlace(title, line), brand, name, kind, values, parsed)
            }
        }
    }

    private fun brandIsFine(title: String, line: Int, brand: String, parsed: ParsedSheet): Boolean {
        val brandTitle = catalogs.text(Metadata.Sheet.BRAND)
        if (brand.isEmpty()) {
            parsed.errors.add(error(title, line, brandTitle, Metadata.Errors.SHEET_BRAND_MISSING))
            return false
        }
        if (brand.length > Metadata.Limits.BRAND_NAME_MAX) {
            parsed.errors.add(tooLong(title, line, brandTitle, brand, Metadata.Limits.BRAND_NAME_MAX))
            return false
        }
        return true
    }

    /** Gives the row's values to one of its models; a model met twice (or on sheets of two types) is an error. */
    private fun addModel(
        place: SheetPlace,
        brand: String,
        name: String,
        kind: SheetKind,
        values: SheetModel,
        parsed: ParsedSheet,
    ) {
        val model = parsed.models.getOrPut(modelKey(brand, name)) { SheetModel(brand, name, kind.type) }
        val earlier = if (kind.prices) model.pricesAt else model.durationsAt
        if (earlier != null || model.type != kind.type) {
            val first = earlier ?: model.pricesAt ?: model.durationsAt
            val column = catalogs.text(Metadata.Sheet.MODELS)
            val code = Metadata.Errors.SHEET_MODEL_TWICE
            parsed.errors.add(error(place.sheet, place.row, column, code, name, first?.row ?: place.row))
            return
        }
        if (kind.prices) {
            model.pricesAt = place
            model.prices.putAll(values.prices)
        } else {
            model.durationsAt = place
            model.durations.putAll(values.durations)
        }
    }

    /** Reads the service cells of a row into [into]; bad cells become errors. */
    private fun readValues(
        title: String,
        row: Row,
        kind: SheetKind,
        columns: SheetColumns,
        into: SheetModel,
        parsed: ParsedSheet,
    ) {
        val line = row.rowNum + 1
        val fromPrefix = catalogs.text(Metadata.Sheet.FROM)
        for ((column, service) in columns.services) {
            val cell = row.getCell(column)
            val read: CellRead<*> = if (kind.prices) readMarkedPrice(cell, fromPrefix) else readDuration(cell)
            if (read.error != null) {
                parsed.errors.add(error(title, line, service.name, read.error, *read.args.toTypedArray()))
            } else if (kind.prices) {
                into.prices[service] = read.value as SheetPrice?
            } else {
                into.durations[service] = read.value as Int?
            }
        }
    }

    private fun tooLong(sheet: String, row: Int, column: String, name: String, max: Int) =
        error(sheet, row, column, Metadata.Errors.SHEET_NAME_TOO_LONG, name, max)

    private fun error(sheet: String, row: Int?, column: String?, code: String, vararg args: Any) =
        SheetError(sheet, row, column, catalogs.text(code, *args))
}
