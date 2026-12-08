package ru.lcdmaster.catalog

import org.apache.poi.ss.usermodel.Cell
import org.apache.poi.xssf.usermodel.XSSFWorkbook
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.Arguments
import org.junit.jupiter.params.provider.MethodSource
import ru.lcdmaster.catalog.service.CellRead
import ru.lcdmaster.catalog.service.distance
import ru.lcdmaster.catalog.service.readDuration
import ru.lcdmaster.catalog.service.readPrice
import ru.lcdmaster.catalog.service.readMarkedPrice
import ru.lcdmaster.catalog.service.SheetPrice

class CellReadTest {
    private val book = XSSFWorkbook()
    private val row = book.createSheet().createRow(0)

    @AfterEach fun close() = book.close()

    private fun cell(): Cell = row.createCell(row.physicalNumberOfCells)

    @ParameterizedTest(name = "text \"{0}\"")
    @MethodSource("texts")
    fun `price typed as text`(text: String, expected: CellRead<Int>) {
        val cell = cell()
        cell.setCellValue(text)
        assertEquals(expected, readPrice(cell))
    }

    @ParameterizedTest(name = "number {0}")
    @MethodSource("numbers")
    fun `price stored as a number`(value: Double, expected: CellRead<Int>) {
        val cell = cell()
        cell.setCellValue(value)
        assertEquals(expected, readPrice(cell))
    }

    @Test
    fun `a formula is read by its saved value, an empty cell is no price`() {
        val formula = cell()
        formula.cellFormula = "2000+2500"
        book.creationHelper.createFormulaEvaluator().evaluateFormulaCell(formula)
        assertEquals(CellRead(4500), readPrice(formula))
        assertEquals(CellRead<Int>(null), readPrice(cell()))
        assertEquals(CellRead<Int>(null), readPrice(null))
        val flag = cell()
        flag.setCellValue(true)
        assertEquals(Metadata.Errors.SHEET_PRICE_NOT_NUMBER, readPrice(flag).error)
    }

    @ParameterizedTest(name = "marked \"{0}\"")
    @MethodSource("marked")
    fun `a price may carry the from mark`(text: String, expected: CellRead<SheetPrice>) {
        val cell = cell()
        cell.setCellValue(text)
        assertEquals(expected, readMarkedPrice(cell, FROM))
    }

    @Test
    fun `a number is a plain price for the marked reader too`() {
        val cell = cell()
        cell.setCellValue(4500.0)
        assertEquals(CellRead(SheetPrice(4500, from = false)), readMarkedPrice(cell, FROM))
        assertEquals(CellRead<SheetPrice>(null), readMarkedPrice(cell(), FROM))
    }

    @ParameterizedTest(name = "time \"{0}\"")
    @MethodSource("durations")
    fun `repair time typed as hours`(text: String, expected: CellRead<Int>) {
        val cell = cell()
        cell.setCellValue(text)
        assertEquals(expected, readDuration(cell))
    }

    @Test
    fun `a repair time stored as a number of hours`() {
        val half = cell()
        half.setCellValue(0.5)
        assertEquals(CellRead(30), readDuration(half))
        val two = cell()
        two.setCellValue(2.0)
        assertEquals(CellRead(120), readDuration(two))
        val zero = cell()
        zero.setCellValue(0.0)
        assertEquals(badTime, readDuration(zero))
        assertEquals(CellRead<Int>(null), readDuration(cell()))
    }

    @Test
    fun `distance counts letters to change`() {
        assertEquals(0, distance("iphone13", "iphone13"))
        assertEquals(1, distance("galxya55", "galaxya55"))
        assertEquals(3, distance("abc", ""))
    }

    companion object {
        /** "ot": the word of the mark as messages.properties has it. */
        private const val FROM = "\u043e\u0442"

        @JvmStatic
        fun marked(): List<Arguments> {
            val from = { rub: Int -> CellRead(SheetPrice(rub, from = true)) }
            val notNumberMarked = CellRead<SheetPrice>(null, Metadata.Errors.SHEET_PRICE_NOT_NUMBER)
            return listOf(
                Arguments.of("4500", CellRead(SheetPrice(4500, from = false))),
                Arguments.of("$FROM 4500", from(4500)),
                Arguments.of("${FROM.uppercase()}4500", from(4500)),
                Arguments.of("$FROM 4\u00A0500 \u20BD", from(4500)),
                Arguments.of(FROM, notNumberMarked),
                Arguments.of("$FROM -5", CellRead<SheetPrice>(null, Metadata.Errors.SHEET_PRICE_NEGATIVE)),
                Arguments.of("$FROM ${FROM}", notNumberMarked),
            )
        }

        private val notNumber = CellRead<Int>(null, Metadata.Errors.SHEET_PRICE_NOT_NUMBER)
        private val negative = CellRead<Int>(null, Metadata.Errors.SHEET_PRICE_NEGATIVE)
        private val tooBig = CellRead<Int>(null, Metadata.Errors.SHEET_PRICE_TOO_BIG, listOf(Metadata.Limits.PRICE_MAX))

        private val badTime =
            CellRead<Int>(null, Metadata.Errors.SHEET_DURATION_BAD, listOf(Metadata.Limits.DURATION_MAX_HOURS))

        @JvmStatic
        fun durations(): List<Arguments> = listOf(
            Arguments.of("0,5", CellRead(30)),
            Arguments.of("0.5", CellRead(30)),
            // "1,5 ch" (hours) as people type it.
            Arguments.of("1,5 \u0447", CellRead(90)),
            Arguments.of(" 2 ", CellRead(120)),
            Arguments.of("720", CellRead(43_200)),
            Arguments.of("", CellRead<Int>(null)),
            Arguments.of("0", badTime),
            Arguments.of("-1", badTime),
            Arguments.of("721", badTime),
            // "bystro" (quickly).
            Arguments.of("\u0431\u044b\u0441\u0442\u0440\u043e", badTime),
        )

        @JvmStatic
        fun texts(): List<Arguments> = listOf(
            Arguments.of("4500", CellRead(4500)),
            Arguments.of("4 500", CellRead(4500)),
            Arguments.of("4 500", CellRead(4500)),
            Arguments.of("4 500 ₽", CellRead(4500)),
            Arguments.of(" 5 990₽ ", CellRead(5990)),
            Arguments.of("0", CellRead(0)),
            Arguments.of("", CellRead<Int>(null)),
            Arguments.of("   ", CellRead<Int>(null)),
            // "dorogo" and "ot 4500" (from 4500) typed in Russian.
            Arguments.of("\u0434\u043E\u0440\u043E\u0433\u043E", notNumber),
            Arguments.of("\u043E\u0442 4500", notNumber),
            Arguments.of("4500.5", notNumber),
            Arguments.of("-1", negative),
            Arguments.of("- 300", negative),
            Arguments.of("1000001", tooBig),
            Arguments.of("99999999999999999999", tooBig),
        )

        @JvmStatic
        fun numbers(): List<Arguments> = listOf(
            Arguments.of(4500.0, CellRead(4500)),
            Arguments.of(0.0, CellRead(0)),
            Arguments.of(4500.5, notNumber),
            Arguments.of(-1.0, negative),
            Arguments.of(2_000_000.0, tooBig),
        )
    }
}
