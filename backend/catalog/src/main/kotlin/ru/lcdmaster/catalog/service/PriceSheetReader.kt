package ru.lcdmaster.catalog.service

import org.apache.poi.ss.usermodel.Sheet
import org.apache.poi.xssf.usermodel.XSSFWorkbook
import org.springframework.stereotype.Component
import ru.lcdmaster.catalog.Metadata
import ru.lcdmaster.catalog.dto.SheetError
import ru.lcdmaster.catalog.entity.RepairService
import ru.lcdmaster.common.entity.DeviceType
import java.io.ByteArrayInputStream

/** Where a model was found: the sheet title and the row number as Excel shows it. */
data class SheetPlace(val sheet: String, val row: Int)

/**
 * One model as the file describes it. A service missing from [prices] or [durations] was not in the file
 * and stays as it is; a service mapped to null is emptied.
 */
class SheetModel(val brand: String, val name: String, val type: DeviceType) {
    val prices = LinkedHashMap<RepairService, SheetPrice?>()
    /** Repair times in minutes. */
    val durations = LinkedHashMap<RepairService, Int?>()
    var pricesAt: SheetPlace? = null
    var durationsAt: SheetPlace? = null
}

data class SheetFavorite(val name: String, val row: Int)

/** Everything read from the file: models by [modelKey], the "most repaired" list if the sheet is there, errors. */
class ParsedSheet {
    val models = LinkedHashMap<String, SheetModel>()
    var favorites: List<SheetFavorite>? = null
    val errors = mutableListOf<SheetError>()
}

fun modelKey(brand: String, name: String): String = sheetKey(brand) + "\n" + sheetKey(name)

/** What a sheet holds, found by its title: "prices · phones" (in Russian) holds phone prices. */
data class SheetKind(val type: DeviceType, val prices: Boolean)

/** Reads an uploaded price sheet (specs/price-sheet). Nothing is written here: the planner compares, apply writes. */
@Component
class PriceSheetReader(private val catalogs: PriceSheetCatalogs, private val tables: SheetTableReader) {
    fun read(bytes: ByteArray, catalog: PriceSheetCatalog): ParsedSheet {
        val parsed = ParsedSheet()
        if (bytes.size > Metadata.Sheet.MAX_BYTES) {
            parsed.errors.add(fileError(Metadata.Errors.SHEET_TOO_BIG))
            return parsed
        }
        val book = open(bytes)
        if (book == null) {
            parsed.errors.add(fileError(Metadata.Errors.SHEET_UNREADABLE))
            return parsed
        }
        book.use { readBook(it, catalog, parsed) }
        return parsed
    }

    /** A damaged file, a file of another format or a zip bomb (POI refuses it) is simply not a price sheet. */
    @Suppress("TooGenericExceptionCaught", "SwallowedException")
    private fun open(bytes: ByteArray): XSSFWorkbook? {
        try {
            return XSSFWorkbook(ByteArrayInputStream(bytes))
        } catch (e: Exception) {
            return null
        }
    }

    private fun readBook(book: XSSFWorkbook, catalog: PriceSheetCatalog, parsed: ParsedSheet) {
        var rows = 0
        for (sheet in book) rows += sheet.physicalNumberOfRows
        if (rows > Metadata.Sheet.MAX_ROWS) {
            parsed.errors.add(fileError(Metadata.Errors.SHEET_TOO_MANY_ROWS, Metadata.Sheet.MAX_ROWS))
            return
        }
        val kinds = sheetKinds()
        val favoritesTitle = sheetKey(catalogs.text(Metadata.Sheet.FAVORITES))
        val pricesPrefix = sheetKey(catalogs.text(Metadata.Sheet.PRICES, ""))
        val durationsPrefix = sheetKey(catalogs.text(Metadata.Sheet.DURATIONS, ""))
        for (sheet in book) {
            val title = sheetKey(sheet.sheetName)
            val kind = kinds[title]
            if (kind != null) {
                tables.read(sheet, kind, catalog, parsed)
            } else if (title == favoritesTitle) {
                parsed.favorites = readFavorites(sheet)
            } else if (title.startsWith(pricesPrefix) || title.startsWith(durationsPrefix)) {
                val message = catalogs.text(Metadata.Errors.SHEET_UNKNOWN_TYPE)
                parsed.errors.add(SheetError(sheet.sheetName, null, null, message))
            }
            // Any other sheet (notes, a copy) is not part of the price list and is skipped.
        }
    }

    private fun sheetKinds(): Map<String, SheetKind> {
        val kinds = HashMap<String, SheetKind>()
        for (type in DeviceType.entries) {
            kinds[sheetKey(catalogs.pricesTitle(type))] = SheetKind(type, prices = true)
            kinds[sheetKey(catalogs.durationsTitle(type))] = SheetKind(type, prices = false)
        }
        return kinds
    }

    /** One full model name per row; the title row (column title "model") is skipped. */
    private fun readFavorites(sheet: Sheet): List<SheetFavorite> {
        val header = sheetKey(catalogs.text(Metadata.Sheet.MODEL))
        val out = mutableListOf<SheetFavorite>()
        for (row in sheet) {
            val name = cellText(row.getCell(0))
            val isHeader = row.rowNum == 0 && sheetKey(name) == header
            if (name.isNotEmpty() && !isHeader) out.add(SheetFavorite(name, row.rowNum + 1))
        }
        return out
    }

    private fun fileError(code: String, vararg args: Any) = SheetError(null, null, null, catalogs.text(code, *args))
}
