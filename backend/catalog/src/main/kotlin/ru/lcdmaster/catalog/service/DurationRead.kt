package ru.lcdmaster.catalog.service

import org.apache.poi.ss.usermodel.Cell
import org.apache.poi.ss.usermodel.CellType
import ru.lcdmaster.catalog.Metadata
import kotlin.math.roundToLong

/** "ch" (hours) after a repair time: "1,5 ch". */
private const val HOURS_MARK = "\u0447"
private val HOURS = Regex("""\d+(\.\d+)?""")

/** A repair time in hours ("0,5", "1.5", "2 ch", or a number cell), read as minutes. Empty means no time. */
fun readDuration(cell: Cell?): CellRead<Int> {
    if (cell == null) return CellRead(null)
    return when (kind(cell)) {
        CellType.BLANK -> CellRead(null)
        CellType.NUMERIC -> minutesOf(cell.numericCellValue)
        CellType.STRING -> durationOf(cell.stringCellValue)
        else -> badDuration()
    }
}

fun durationOf(text: String): CellRead<Int> {
    val cleaned = hoursText(text)
    if (cleaned.isEmpty()) return CellRead(null)
    if (!HOURS.matches(cleaned)) return badDuration()
    return minutesOf(cleaned.toDouble())
}

/** "1,5 ch" becomes "1.5": no spaces, a point for the comma, no hours mark. */
private fun hoursText(text: String): String {
    val cleaned = text.replace(SPACES, "").lowercase().replace(',', '.')
    if (cleaned.endsWith(HOURS_MARK)) return cleaned.dropLast(HOURS_MARK.length)
    return cleaned
}

/** Hours to whole minutes; from 1 minute to the limit in hours. */
fun minutesOf(hours: Double): CellRead<Int> {
    if (hours.isNaN() || hours > Metadata.Limits.DURATION_MAX_HOURS) return badDuration()
    val minutes = (hours * Metadata.Limits.MINUTES_IN_HOUR).roundToLong()
    if (minutes < Metadata.Limits.DURATION_MIN_MINUTES) return badDuration()
    return CellRead(minutes.toInt())
}

private fun badDuration() =
    CellRead<Int>(null, Metadata.Errors.SHEET_DURATION_BAD, listOf(Metadata.Limits.DURATION_MAX_HOURS))
