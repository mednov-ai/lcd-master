package ru.lcdmaster.catalog.service

import org.apache.poi.ss.usermodel.Cell
import org.apache.poi.ss.usermodel.CellType
import ru.lcdmaster.catalog.Metadata

/** A price read from the file: rubles and the "from" mark. */
data class SheetPrice(val rub: Int, val from: Boolean)

/**
 * A price cell that may carry the "from" mark: "4500", "from 4500", "FROM4500", "from 4 500 rub".
 * [fromPrefix] is the word of the mark in the sheet's language; case and spaces after it do not matter.
 */
fun readMarkedPrice(cell: Cell?, fromPrefix: String): CellRead<SheetPrice> {
    if (cell == null || kind(cell) != CellType.STRING) return plain(readPrice(cell))
    val text = cell.stringCellValue.trim()
    if (!text.lowercase().startsWith(fromPrefix.lowercase())) return plain(priceOf(text))
    val rest = text.substring(fromPrefix.length)
    val read = priceOf(rest)
    if (read.error != null) return CellRead(null, read.error, read.args)
    val rub = read.value ?: return CellRead(null, Metadata.Errors.SHEET_PRICE_NOT_NUMBER)
    return CellRead(SheetPrice(rub, from = true))
}

private fun plain(read: CellRead<Int>): CellRead<SheetPrice> {
    if (read.error != null) return CellRead(null, read.error, read.args)
    val rub = read.value ?: return CellRead(null)
    return CellRead(SheetPrice(rub, from = false))
}
