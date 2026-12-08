package ru.lcdmaster.catalog.service

import org.apache.poi.ss.usermodel.CellStyle
import org.apache.poi.ss.usermodel.FillPatternType
import org.apache.poi.ss.usermodel.IndexedColors
import org.apache.poi.ss.usermodel.Row
import org.apache.poi.ss.usermodel.Sheet
import org.apache.poi.xssf.usermodel.XSSFWorkbook
import org.springframework.stereotype.Component
import ru.lcdmaster.catalog.Metadata
import ru.lcdmaster.catalog.entity.DeviceModel
import ru.lcdmaster.catalog.entity.RepairService
import ru.lcdmaster.common.entity.DeviceType
import java.io.ByteArrayOutputStream

/** Models of one brand that share every price and time: one row of the sheet. */
class SheetRow(val models: MutableList<DeviceModel>, val favorite: Boolean) {
    val first: DeviceModel get() = models.first()
}

private const val CHARACTER_WIDTH = 256
/** Brand and models come before the service columns. */
private const val NAME_COLUMNS = 2

/**
 * Writes the price sheet (specs/price-sheet): for every device type with models a sheet of prices and a sheet
 * of repair times, plus the "most repaired" list. Hidden services are left out.
 */
@Component
class PriceSheetExport(private val catalogs: PriceSheetCatalogs) {
    fun write(catalog: PriceSheetCatalog): ByteArray {
        XSSFWorkbook().use { book ->
            val styles = Styles(book)
            val types = catalog.models.map { it.deviceType }.distinct().sortedBy { it.ordinal }
            for (type in types) {
                val columns = catalog.servicesOf(type).filter { it.visible }
                val rows = rows(catalog, type, columns)
                pricesSheet(book.createSheet(catalogs.pricesTitle(type)), catalog, columns, rows, styles)
                durationsSheet(book.createSheet(catalogs.durationsTitle(type)), catalog, columns, rows, styles)
            }
            favoritesSheet(book.createSheet(catalogs.text(Metadata.Sheet.FAVORITES)), catalog, styles)
            val out = ByteArrayOutputStream()
            book.write(out)
            return out.toByteArray()
        }
    }

    /** Groups models with equal cells; a "most repaired" model always gets a row of its own. */
    fun rows(catalog: PriceSheetCatalog, type: DeviceType, columns: List<RepairService>): List<SheetRow> {
        val favorites = catalog.favorites.map { it.model.id }.toSet()
        val groups = HashMap<Pair<Any, List<Any?>>, SheetRow>()
        val out = mutableListOf<SheetRow>()
        for (model in catalog.models.filter { it.deviceType == type }) {
            val key = model.brand.id!! to columns.map { cellKey(catalog, model, it) }
            val group = groups[key]
            if (model.id in favorites) {
                out.add(SheetRow(mutableListOf(model), favorite = true))
            } else if (group != null) {
                group.models.add(model)
            } else {
                val row = SheetRow(mutableListOf(model), favorite = false)
                groups[key] = row
                out.add(row)
            }
        }
        return out
    }

    private fun cellKey(catalog: PriceSheetCatalog, model: DeviceModel, service: RepairService): List<Any?> {
        val price = catalog.price(model, service)
        return listOf(price?.priceRub, price?.fromPrice, price?.durationMinutes)
    }

    private fun pricesSheet(
        sheet: Sheet,
        catalog: PriceSheetCatalog,
        columns: List<RepairService>,
        rows: List<SheetRow>,
        styles: Styles,
    ) {
        val titles = listOf(Metadata.Sheet.BRAND, Metadata.Sheet.MODELS).map { catalogs.text(it) }
        header(sheet, titles + columns.map { it.name }, styles)
        val fromPrefix = catalogs.text(Metadata.Sheet.FROM)
        for ((index, row) in rows.withIndex()) {
            val line = sheet.createRow(index + 1)
            names(line, row, styles)
            for ((column, service) in columns.withIndex()) {
                val cell = line.createCell(column + NAME_COLUMNS)
                cell.cellStyle = styles.pick(row.favorite)
                val price = catalog.price(row.first, service)
                val rub = price?.priceRub
                if (rub == null) continue
                // A "from" price is text, so the mark stays readable: "from 4500".
                if (price.fromPrice) cell.setCellValue(fromPrefix + " " + rub) else cell.setCellValue(rub.toDouble())
            }
        }
        layout(sheet, NAME_COLUMNS, columns.size)
    }

    private fun durationsSheet(
        sheet: Sheet,
        catalog: PriceSheetCatalog,
        columns: List<RepairService>,
        rows: List<SheetRow>,
        styles: Styles,
    ) {
        val titles = listOf(Metadata.Sheet.BRAND, Metadata.Sheet.MODELS).map { catalogs.text(it) }
        header(sheet, titles + columns.map { it.name }, styles)
        for ((index, row) in rows.withIndex()) {
            val line = sheet.createRow(index + 1)
            names(line, row, styles)
            for ((column, service) in columns.withIndex()) {
                val cell = line.createCell(column + NAME_COLUMNS)
                cell.cellStyle = styles.hours(row.favorite)
                val minutes = catalog.price(row.first, service)?.durationMinutes
                // Hours as a number, so the spreadsheet shows "0,5" in a Russian locale.
                if (minutes != null) cell.setCellValue(minutes.toDouble() / Metadata.Limits.MINUTES_IN_HOUR)
            }
        }
        layout(sheet, NAME_COLUMNS, columns.size)
    }

    private fun favoritesSheet(sheet: Sheet, catalog: PriceSheetCatalog, styles: Styles) {
        header(sheet, listOf(catalogs.text(Metadata.Sheet.MODEL)), styles)
        for ((index, favorite) in catalog.favorites.withIndex()) {
            text(sheet.createRow(index + 1), 0, favorite.model.fullName, styles.plain)
        }
        sheet.setColumnWidth(0, Metadata.Sheet.NAME_WIDTH * CHARACTER_WIDTH)
    }

    private fun header(sheet: Sheet, titles: List<String>, styles: Styles) {
        val row = sheet.createRow(0)
        for ((index, title) in titles.withIndex()) text(row, index, title, styles.header)
    }

    private fun names(line: Row, row: SheetRow, styles: Styles) {
        val separator = Metadata.Sheet.NAME_SEPARATOR + " "
        text(line, 0, row.first.brand.name, styles.pick(row.favorite))
        text(line, 1, row.models.joinToString(separator) { it.name }, styles.pick(row.favorite))
    }

    private fun text(row: Row, column: Int, value: String?, style: CellStyle) {
        val cell = row.createCell(column)
        cell.cellStyle = style
        if (!value.isNullOrEmpty()) cell.setCellValue(value)
    }

    /** Names stay in sight while scrolling: the header row and the name columns are frozen. */
    private fun layout(sheet: Sheet, nameColumns: Int, cells: Int) {
        sheet.createFreezePane(nameColumns, 1)
        sheet.setColumnWidth(0, Metadata.Sheet.CELL_WIDTH * CHARACTER_WIDTH)
        sheet.setColumnWidth(1, Metadata.Sheet.NAME_WIDTH * CHARACTER_WIDTH)
        for (column in 2 until nameColumns + cells) {
            sheet.setColumnWidth(column, Metadata.Sheet.CELL_WIDTH * CHARACTER_WIDTH)
        }
    }

    private class Styles(book: XSSFWorkbook) {
        val plain: CellStyle = book.createCellStyle()
        val header: CellStyle = book.createCellStyle()
        /** "Most repaired" rows: bold on a light fill, so they stand out in a long list. */
        val favorite: CellStyle = book.createCellStyle()
        private val plainHours: CellStyle = book.createCellStyle()
        private val favoriteHours: CellStyle = book.createCellStyle()

        init {
            val bold = book.createFont()
            bold.bold = true
            header.setFont(bold)
            header.wrapText = true
            favorite.setFont(bold)
            favorite.fillForegroundColor = IndexedColors.LIGHT_YELLOW.index
            favorite.fillPattern = FillPatternType.SOLID_FOREGROUND
            val format = book.createDataFormat().getFormat(Metadata.Sheet.HOURS_FORMAT)
            plainHours.dataFormat = format
            favoriteHours.cloneStyleFrom(favorite)
            favoriteHours.dataFormat = format
        }

        fun pick(isFavorite: Boolean): CellStyle = if (isFavorite) favorite else plain

        fun hours(isFavorite: Boolean): CellStyle = if (isFavorite) favoriteHours else plainHours
    }
}
