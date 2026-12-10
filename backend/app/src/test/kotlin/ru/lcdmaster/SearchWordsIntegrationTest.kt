package ru.lcdmaster

import org.apache.poi.xssf.usermodel.XSSFWorkbook
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import ru.lcdmaster.catalog.Metadata
import ru.lcdmaster.catalog.dto.BrandInput
import ru.lcdmaster.catalog.dto.ModelInput
import ru.lcdmaster.catalog.dto.SearchWordInput
import ru.lcdmaster.catalog.dto.SheetError
import ru.lcdmaster.catalog.repo.SearchWordRepository
import ru.lcdmaster.catalog.service.CatalogAdminService
import ru.lcdmaster.catalog.service.PriceSheetService
import ru.lcdmaster.catalog.service.PublicCatalogService
import ru.lcdmaster.catalog.service.SearchWordService
import ru.lcdmaster.common.entity.DeviceType
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.support.IntegrationTest
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream

/** specs/catalog-admin "Search spellings" on the real schema: the start, saves, the sheet, edits, the site. */
class SearchWordsIntegrationTest : IntegrationTest() {
    @Autowired lateinit var words: SearchWordRepository
    @Autowired lateinit var service: SearchWordService
    @Autowired lateinit var admin: CatalogAdminService
    @Autowired lateinit var publicCatalog: PublicCatalogService
    @Autowired lateinit var sheet: PriceSheetService
    @Autowired lateinit var messages: Messages

    private fun spellings(word: String): List<String> = words.findAllByWordIn(listOf(word)).single().spellings

    @Test
    fun `at start every word of the seeded catalog has spellings, the site gets them`() {
        val galaxy = spellings("galaxy")
        val established = listOf(
            "\u0433\u0430\u043b\u0430\u043a\u0441\u0438",
            "\u0433\u044d\u043b\u0430\u043a\u0441\u0438",
        )
        assertTrue(galaxy.containsAll(established), "$galaxy")
        val site = publicCatalog.catalog().spellings
        assertTrue("\u0448\u0430\u043e\u043c\u0438" in site.getValue("xiaomi"))
        assertTrue("\u0430\u0439\u0444\u043e\u043d" in site.getValue("iphone"))
    }

    @Test
    fun `a new brand and model get spellings, a hidden model's word stays off the site`() {
        val brand = admin.createBrand(BrandInput("Infinix"))
        admin.createModel(ModelInput(brand.id, "Hot 30"))
        admin.createModel(ModelInput(brand.id, "Quuxzy 1", visible = false))
        assertTrue("\u0438\u043d\u0444\u0438\u043d\u0438\u043a\u0441" in spellings("infinix"))
        assertTrue("\u0445\u043e\u0442" in spellings("hot"))
        assertTrue(spellings("quuxzy").isNotEmpty())
        val site = publicCatalog.catalog().spellings
        assertTrue("hot" in site)
        assertFalse("quuxzy" in site)
    }

    @Test
    fun `models added by the price sheet get spellings`() {
        val phonesType = messages.get(Metadata.Sheet.TYPE_PREFIX + DeviceType.PHONE.name)
        val prices = messages.get(Metadata.Sheet.PRICES, phonesType)
        val book = XSSFWorkbook(ByteArrayInputStream(sheet.download()))
        val phones = book.getSheet(prices)
        val row = phones.createRow(phones.lastRowNum + 1)
        row.createCell(0).setCellValue("Nothingx")
        row.createCell(1).setCellValue("Phonex 2")
        val out = ByteArrayOutputStream()
        book.write(out)
        book.close()
        val bytes = out.toByteArray()
        val report = sheet.check(bytes)
        assertEquals(emptyList<SheetError>(), report.errors)
        sheet.apply(bytes, report.revision)
        assertTrue(spellings("nothingx").isNotEmpty())
        assertTrue(spellings("phonex").isNotEmpty())
    }

    @Test
    fun `an edited word survives the rebuild at start and reaches the site`() {
        val brand = admin.createBrand(BrandInput("Zorpo"))
        admin.createModel(ModelInput(brand.id, "Zorpo 5"))
        val row = words.findAllByWordIn(listOf("zorpo")).single()
        service.update(row.id!!, SearchWordInput(listOf("\u0437\u043e\u0440\u043f\u0430"), row.version))
        service.rebuild()
        assertEquals(listOf("\u0437\u043e\u0440\u043f\u0430"), spellings("zorpo"))
        assertEquals(listOf("\u0437\u043e\u0440\u043f\u0430"), publicCatalog.catalog().spellings.getValue("zorpo"))
        val listed = service.list().single { it.word == "zorpo" }
        assertTrue(listed.edited)
        assertEquals(1, listed.models)
    }
}
