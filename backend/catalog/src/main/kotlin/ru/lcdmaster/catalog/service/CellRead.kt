package ru.lcdmaster.catalog.service

import org.apache.poi.ss.usermodel.Cell
import org.apache.poi.ss.usermodel.CellType
import ru.lcdmaster.catalog.Metadata
import kotlin.math.floor

/** A cell read from the file: the value, or the code of the error that stops it from being one. */
data class CellRead<T>(val value: T?, val error: String? = null, val args: List<Any> = emptyList())

/** Spaces of every kind people and spreadsheets put inside numbers ("4 500", "4 500", "4 500"). */
internal val SPACES = Regex("""[\s\u00A0\u2007\u202F]""")
private const val RUBLE = "₽"
private val DIGITS = Regex("\\d+")

/** A formula is read by the value the spreadsheet saved with it. */
internal fun kind(cell: Cell): CellType {
    if (cell.cellType == CellType.FORMULA) return cell.cachedFormulaResultType
    return cell.cellType
}

private fun wholeText(value: Double): String =
    if (value == floor(value) && !value.isInfinite()) value.toLong().toString() else value.toString()

/** The cell as text: numbers without ".0", formulas by their saved value, empty as "". */
fun cellText(cell: Cell?): String {
    if (cell == null) return ""
    return when (kind(cell)) {
        CellType.STRING -> cell.stringCellValue.trim()
        CellType.NUMERIC -> wholeText(cell.numericCellValue)
        CellType.BOOLEAN -> cell.booleanCellValue.toString()
        else -> ""
    }
}

/**
 * A price in rubles: "4500", 4500, "4 500", "4 500 ₽"; empty means no price.
 * "ot 4500" (from 4500) is an error here.
 */
fun readPrice(cell: Cell?): CellRead<Int> {
    if (cell == null) return CellRead(null)
    return when (kind(cell)) {
        CellType.BLANK -> CellRead(null)
        CellType.NUMERIC -> priceOf(cell.numericCellValue)
        CellType.STRING -> priceOf(cell.stringCellValue)
        else -> CellRead(null, Metadata.Errors.SHEET_PRICE_NOT_NUMBER)
    }
}

fun priceOf(value: Double): CellRead<Int> {
    if (value < 0) return CellRead(null, Metadata.Errors.SHEET_PRICE_NEGATIVE)
    if (value != floor(value)) return CellRead(null, Metadata.Errors.SHEET_PRICE_NOT_NUMBER)
    if (value > Metadata.Limits.PRICE_MAX) return tooBig()
    return CellRead(value.toInt())
}

fun priceOf(text: String): CellRead<Int> {
    val cleaned = text.replace(SPACES, "").replace(RUBLE, "")
    if (cleaned.isEmpty()) return CellRead(null)
    val negative = cleaned.startsWith("-")
    val digits = if (negative) cleaned.substring(1) else cleaned
    if (!DIGITS.matches(digits)) return CellRead(null, Metadata.Errors.SHEET_PRICE_NOT_NUMBER)
    if (negative) return CellRead(null, Metadata.Errors.SHEET_PRICE_NEGATIVE)
    val number = digits.toLongOrNull()
    if (number == null || number > Metadata.Limits.PRICE_MAX) return tooBig()
    return CellRead(number.toInt())
}

private fun tooBig() = CellRead<Int>(null, Metadata.Errors.SHEET_PRICE_TOO_BIG, listOf(Metadata.Limits.PRICE_MAX))
