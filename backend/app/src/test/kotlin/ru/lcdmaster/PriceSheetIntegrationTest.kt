package ru.lcdmaster

import org.apache.poi.ss.usermodel.FillPatternType
import org.apache.poi.ss.usermodel.Row
import org.apache.poi.ss.usermodel.Sheet
import org.apache.poi.xssf.usermodel.XSSFCellStyle
import org.apache.poi.xssf.usermodel.XSSFWorkbook
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import ru.lcdmaster.catalog.Metadata
import ru.lcdmaster.catalog.dto.BrandInput
import ru.lcdmaster.catalog.dto.ModelInput
import ru.lcdmaster.catalog.dto.ServiceInput
import ru.lcdmaster.catalog.dto.SheetError
import ru.lcdmaster.catalog.dto.SheetField
import ru.lcdmaster.catalog.dto.SheetNewModel
import ru.lcdmaster.catalog.dto.TariffRowInput
import ru.lcdmaster.catalog.dto.TariffUpdate
import ru.lcdmaster.catalog.repo.DeviceModelRepository
import ru.lcdmaster.catalog.service.CatalogAdminService
import ru.lcdmaster.catalog.service.PriceSheetService
import ru.lcdmaster.catalog.service.cellText
import ru.lcdmaster.common.entity.DeviceType
import ru.lcdmaster.common.error.ApiException
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.identity.entity.Account
import ru.lcdmaster.identity.repo.AccountRepository
import ru.lcdmaster.support.ApiClient
import ru.lcdmaster.support.IntegrationTest
import org.springframework.security.crypto.password.PasswordEncoder
import java.time.Instant
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.util.UUID
import ru.lcdmaster.common.Metadata as CommonMetadata

/** specs/price-sheet: download, check and apply the .xlsx on the real schema and seeded catalog. */
class PriceSheetIntegrationTest : IntegrationTest() {
    @Autowired lateinit var sheet: PriceSheetService
    @Autowired lateinit var admin: CatalogAdminService
    @Autowired lateinit var models: DeviceModelRepository
    @Autowired lateinit var messages: Messages
    @Autowired lateinit var accounts: AccountRepository
    @Autowired lateinit var encoder: PasswordEncoder

    private val password = "Sheet-pass-42"

    private fun signedIn(username: String, address: String, role: StaffRole): ApiClient {
        if (accounts.findByUsernameIgnoreCase(username) == null) {
            val now = Instant.now()
            val account = Account(username, encoder.encode(password)!!, now, now, fullName = "Name of $username")
            account.roles = mutableSetOf(role)
            accounts.save(account)
        }
        val c = client(address)
        assertEquals(200, c.post("/api/v1/auth/password", mapOf("username" to username, "password" to password)).status)
        c.refreshCsrf()
        return c
    }

    private class Setup(val brand: String, val ids: Map<String, UUID>, val first: UUID, val second: UUID)

    /** A brand of its own, so the seeded catalog and other tests are not touched. */
    private fun brandWith(prices: Map<String, List<Int?>>): Setup {
        val brand = admin.createBrand(BrandInput("Sheet-" + UUID.randomUUID().toString().take(8)))
        val ids = LinkedHashMap<String, UUID>()
        var services: List<UUID> = emptyList()
        for ((name, values) in prices) {
            val model = admin.createModel(ModelInput(brand.id, name))
            services = admin.tariffs(model.id).rows.filter { it.serviceVisible }.map { it.serviceId }
            val rows = values.mapIndexed { i, price -> TariffRowInput(services[i], price, false, null, null) }
            admin.saveTariffs(model.id, TariffUpdate(rows))
            ids[name] = model.id
        }
        return Setup(brand.name, ids, services[0], services[1])
    }

    private fun price(model: UUID, service: UUID): Int? =
        admin.tariffs(model).rows.first { it.serviceId == service }.priceRub

    private fun serviceName(model: UUID, service: UUID): String =
        admin.tariffs(model).rows.first { it.serviceId == service }.serviceName

    private fun book(bytes: ByteArray = sheet.download()) = XSSFWorkbook(ByteArrayInputStream(bytes))

    private fun XSSFWorkbook.bytes(): ByteArray {
        val out = ByteArrayOutputStream()
        write(out)
        close()
        return out.toByteArray()
    }

    private val phonesTitle: String
        get() = messages.get(Metadata.Sheet.PRICES, messages.get(Metadata.Sheet.TYPE_PREFIX + DeviceType.PHONE.name))
    private val timesTitle: String
        get() = messages.get(Metadata.Sheet.DURATIONS, messages.get(Metadata.Sheet.TYPE_PREFIX + DeviceType.PHONE.name))
    private val favoritesTitle get() = messages.get(Metadata.Sheet.FAVORITES)

    private fun Sheet.row(brand: String, names: String): Row =
        first { cellText(it.getCell(0)) == brand && cellText(it.getCell(1)) == names }

    private fun Sheet.column(title: String): Int = getRow(0).first { cellText(it) == title }.columnIndex

    private fun Sheet.addRow(vararg values: Any?): Row {
        val row = createRow(lastRowNum + 1)
        for ((i, value) in values.withIndex()) {
            when (value) {
                is String -> row.createCell(i).setCellValue(value)
                is Int -> row.createCell(i).setCellValue(value.toDouble())
            }
        }
        return row
    }

    @Test
    fun `a downloaded file applied as it is changes nothing`() {
        brandWith(mapOf("Alpha 1" to listOf(1000, 500), "Alpha 1 mini" to listOf(1000, 500)))
        val report = sheet.check(sheet.download())
        assertEquals(emptyList<SheetError>(), report.errors)
        assertTrue(report.changes.isEmpty(), "changes: ${report.changes.take(3)}")
        assertTrue(report.cleared.isEmpty())
        assertTrue(report.newModels.isEmpty())
        assertNull(report.favorites)
    }

    @Test
    fun `download groups equal models, keeps favorites apart and leaves hidden services out`() {
        val setup = brandWith(
            mapOf("Alpha 1" to listOf(1000, 500), "Alpha 1 mini" to listOf(1000, 500), "Beta" to listOf(2000, 500)),
        )
        val hidden = admin.createService(ServiceInput("Hidden " + UUID.randomUUID(), sort = 999, visible = false))
        val favorite = admin.favorites().first()
        book().use { book ->
            val phones = book.getSheet(phonesTitle)
            assertTrue(phones.getRow(0).none { cellText(it) == hidden.name }, "hidden service column")
            val group = phones.row(setup.brand, "Alpha 1; Alpha 1 mini")
            val first = phones.column(serviceName(setup.ids.getValue("Beta"), setup.first))
            assertEquals("1000", cellText(group.getCell(first)))
            phones.row(setup.brand, "Beta")
            val style = phones.row(favorite.brandName, favorite.name).getCell(1).cellStyle as XSSFCellStyle
            assertTrue(style.font.bold, "favorite in bold")
            assertEquals(FillPatternType.SOLID_FOREGROUND, style.fillPattern)
            val list = book.getSheet(favoritesTitle).drop(1).map { cellText(it.getCell(0)) }
            assertEquals(admin.favorites().map { "${it.brandName} ${it.name}" }, list)
        }
    }

    @Test
    fun `check reports every error with its sheet, row and column and apply refuses the file`() {
        val setup = brandWith(mapOf("Alpha 1" to listOf(1000, 500)))
        val alpha = setup.ids.getValue("Alpha 1")
        val first = serviceName(alpha, setup.first)
        val second = serviceName(alpha, setup.second)
        val bytes = book().use { book ->
            val phones = book.getSheet(phonesTitle)
            val row = phones.row(setup.brand, "Alpha 1")
            // "dorogo" (expensive) instead of a price.
            row.getCell(phones.column(first)).setCellValue("\u0434\u043E\u0440\u043E\u0433\u043E")
            row.getCell(phones.column(second)).setCellValue(-1.0)
            phones.addRow(setup.brand, "Alpha 1")
            phones.getRow(0).createCell(phones.getRow(0).lastCellNum.toInt()).setCellValue("Nope service")
            book.createSheet(messages.get(Metadata.Sheet.PRICES, "Fridges"))
            val favorites = book.getSheet(favoritesTitle)
            val names = models.findAllByOrderBySortAscNameAsc().take(Metadata.Favorites.MAX + 1).map { it.fullName }
            for ((i, name) in names.withIndex()) {
                val row = favorites.getRow(i + 1) ?: favorites.createRow(i + 1)
                row.createCell(0).setCellValue(name)
            }
            book.bytes()
        }
        val report = sheet.check(bytes)
        val line = book(bytes).use { it.getSheet(phonesTitle).row(setup.brand, "Alpha 1").rowNum + 1 }
        val models = messages.get(Metadata.Sheet.MODELS)
        val fridges = messages.get(Metadata.Sheet.PRICES, "Fridges")
        val limit = messages.get(Metadata.Errors.FAVORITES_LIMIT, Metadata.Favorites.MAX)
        val expected = listOf(
            SheetError(phonesTitle, line, first, messages.get(Metadata.Errors.SHEET_PRICE_NOT_NUMBER)),
            SheetError(phonesTitle, line, second, messages.get(Metadata.Errors.SHEET_PRICE_NEGATIVE)),
            SheetError(phonesTitle, 1, "Nope service", messages.get(Metadata.Errors.SHEET_UNKNOWN_SERVICE)),
            SheetError(fridges, null, null, messages.get(Metadata.Errors.SHEET_UNKNOWN_TYPE)),
            SheetError(favoritesTitle, null, null, limit),
        )
        for (error in expected) assertTrue(error in report.errors, "$error in ${report.errors}")
        assertTrue(report.errors.any { it.column == models && it.message.contains("Alpha 1") }, "model twice")

        val e = runCatching { sheet.apply(bytes, report.revision) }.exceptionOrNull() as ApiException
        assertEquals(Metadata.Errors.SHEET_HAS_ERRORS, e.code)
        assertEquals(1000, price(alpha, setup.first))
    }

    @Test
    fun `a new model is reported with a similar existing one`() {
        val apple = models.findBySlugAndVisibleTrueAndBrandVisibleTrue("apple-iphone-13")!!.brand.name
        val bytes = book().use { book ->
            book.getSheet(phonesTitle).addRow(apple, "iPhone13")
            book.getSheet(phonesTitle).addRow(apple, "iPhone 99")
            book.bytes()
        }
        val report = sheet.check(bytes)
        assertEquals(emptyList<SheetError>(), report.errors)
        assertEquals(
            listOf(
                SheetNewModel(apple, "iPhone13", DeviceType.PHONE, false, "iPhone 13"),
                SheetNewModel(apple, "iPhone 99", DeviceType.PHONE, false, null),
            ),
            report.newModels,
        )
    }

    @Test
    fun `edit, split a row, add a model, clear a price and delete a row, then apply`() {
        val setup = brandWith(
            mapOf("Alpha 1" to listOf(1000, 500), "Alpha 1 mini" to listOf(1000, 500), "Beta" to listOf(2000, 700)),
        )
        val alpha = setup.ids.getValue("Alpha 1")
        val first = serviceName(alpha, setup.first)
        val second = serviceName(alpha, setup.second)
        val bytes = book().use { book ->
            val phones = book.getSheet(phonesTitle)
            val group = phones.row(setup.brand, "Alpha 1; Alpha 1 mini")
            group.getCell(1).setCellValue("Alpha 1")
            group.getCell(phones.column(first)).setCellValue("5 990 ₽")
            group.getCell(phones.column(second)).setBlank()
            val mini = phones.addRow(setup.brand, "Alpha 1 mini")
            mini.createCell(phones.column(first)).setCellValue(1500.0)
            mini.createCell(phones.column(second)).setCellValue(500.0)
            phones.addRow(setup.brand, "Alpha 2").createCell(phones.column(first)).setCellValue(800.0)
            phones.removeRow(phones.row(setup.brand, "Beta"))
            book.bytes()
        }
        val report = sheet.check(bytes)
        assertEquals(emptyList<SheetError>(), report.errors)
        val ours = report.changes.filter { it.brand == setup.brand }
        val changes = ours.map { listOf(it.model, it.service, it.field, it.before, it.after) }
        assertTrue(listOf("Alpha 1", first, SheetField.PRICE, "1000", "5990") in changes, "$changes")
        assertTrue(listOf("Alpha 1 mini", first, SheetField.PRICE, "1000", "1500") in changes, "$changes")
        assertEquals(listOf("Alpha 1" to second), report.cleared.map { it.model to it.service })
        assertEquals(listOf("Alpha 2"), report.newModels.map { it.name })

        val applied = sheet.apply(bytes, report.revision)
        assertEquals(1, applied.models)
        assertEquals(5990, price(alpha, setup.first))
        assertNull(price(alpha, setup.second))
        val mini = setup.ids.getValue("Alpha 1 mini")
        assertEquals(1500, price(mini, setup.first))
        assertEquals(500, price(mini, setup.second))
        assertEquals(2000, price(setup.ids.getValue("Beta"), setup.first), "a deleted row keeps its model")
        val brandId = admin.model(alpha).brandId
        val created = admin.models(brandId).first { it.name == "Alpha 2" }
        assertTrue(created.visible)
        assertEquals(800, price(created.id, setup.first))
        assertEquals(DeviceType.PHONE, models.findById(created.id).get().deviceType)
    }

    @Test
    fun `repair times are hours on the time sheet and an old demo column is skipped`() {
        val setup = brandWith(mapOf("Alpha 1" to listOf(1000, 500)))
        val alpha = setup.ids.getValue("Alpha 1")
        val row = admin.tariffs(alpha).rows.first { it.serviceId == setup.first }
        admin.saveTariffs(alpha, TariffUpdate(listOf(TariffRowInput(setup.first, 1000, false, 30, row.version))))
        val first = serviceName(alpha, setup.first)
        val bytes = book().use { book ->
            val times = book.getSheet(timesTitle)
            val cell = times.row(setup.brand, "Alpha 1").getCell(times.column(first))
            assertEquals(0.5, cell.numericCellValue)
            // "1,5 ch" (hours) typed as text.
            cell.setCellValue("1,5 \u0447")
            val phones = book.getSheet(phonesTitle)
            val demo = phones.getRow(0).lastCellNum.toInt()
            phones.getRow(0).createCell(demo).setCellValue(messages.get(Metadata.Sheet.LEGACY_DEMO_COLUMN))
            // "da" (yes) in the old demo column.
            phones.row(setup.brand, "Alpha 1").createCell(demo).setCellValue("\u0434\u0430")
            book.bytes()
        }
        val report = sheet.check(bytes)
        assertEquals(emptyList<SheetError>(), report.errors)
        val ours = report.changes.filter { it.brand == setup.brand }.map { listOf(it.field, it.before, it.after) }
        assertEquals(listOf(listOf(SheetField.DURATION, "30", "90")), ours)
        sheet.apply(bytes, report.revision)
        assertEquals(90, admin.tariffs(alpha).rows.first { it.serviceId == setup.first }.durationMinutes)
    }

    @Test
    fun `a from price is written as text and a from typed in the file is applied`() {
        val setup = brandWith(mapOf("Alpha 1" to listOf(1000, 500), "Alpha 2" to listOf(1000, 500)))
        val alpha = setup.ids.getValue("Alpha 1")
        val row = admin.tariffs(alpha).rows.first { it.serviceId == setup.second }
        admin.saveTariffs(alpha, TariffUpdate(listOf(TariffRowInput(setup.second, 500, true, null, row.version))))
        val from = messages.get(Metadata.Sheet.FROM)
        val first = serviceName(alpha, setup.first)
        val second = serviceName(alpha, setup.second)
        val bytes = book().use { book ->
            val phones = book.getSheet(phonesTitle)
            // The mark is part of the grouping key: the models are in rows of their own now.
            val own = phones.row(setup.brand, "Alpha 1")
            assertEquals("$from 500", cellText(own.getCell(phones.column(second))))
            val other = phones.row(setup.brand, "Alpha 2")
            other.getCell(phones.column(first)).setCellValue("${from.uppercase()}1000")
            book.bytes()
        }
        val report = sheet.check(bytes)
        assertEquals(emptyList<SheetError>(), report.errors)
        val ours = report.changes.filter { it.brand == setup.brand }
        assertEquals(1, ours.size, ours.toString())
        val change = ours.single()
        val seen = listOf(change.model, change.before, change.after, change.beforeFrom, change.afterFrom)
        assertEquals(listOf("Alpha 2", "1000", "1000", false, true), seen)
        sheet.apply(bytes, report.revision)
        val alpha2 = setup.ids.getValue("Alpha 2")
        assertTrue(admin.tariffs(alpha2).rows.first { it.serviceId == setup.first }.fromPrice)
        assertTrue(sheet.check(sheet.download()).changes.none { it.brand == setup.brand })
    }

    @Test
    fun `the old site price list goes round the file and a from typed for iPhone 13 is one change`() {
        val laptopType = messages.get(Metadata.Sheet.TYPE_PREFIX + DeviceType.LAPTOP.name)
        val laptops = messages.get(Metadata.Sheet.PRICES, laptopType)
        val from = messages.get(Metadata.Sheet.FROM)
        val bytes = book().use { book ->
            assertNotNull(book.getSheet(laptops), "laptop sheet")
            val phones = book.getSheet(phonesTitle)
            // One price for the whole Xiaomi page: all its models but the favorite share a row.
            val xiaomi = phones.first { cellText(it.getCell(0)) == "Xiaomi" && "Xiaomi 14T" in cellText(it.getCell(1)) }
            assertTrue("POCO X6" in cellText(xiaomi.getCell(1)), cellText(xiaomi.getCell(1)))
            val iphone = phones.row("Apple", "iPhone 13")
            val battery = iphone.getCell(phones.column(BATTERY))
            assertEquals("4490", cellText(battery))
            battery.setCellValue("$from 4490")
            book.bytes()
        }
        val report = sheet.check(bytes)
        assertEquals(emptyList<SheetError>(), report.errors)
        val change = report.changes.single()
        assertEquals(listOf("iPhone 13", false, true), listOf(change.model, change.beforeFrom, change.afterFrom))
    }

    @Test
    fun `a repair time out of range is an error at the field`() {
        val setup = brandWith(mapOf("Alpha 1" to listOf(1000, 500)))
        val alpha = setup.ids.getValue("Alpha 1")
        val boss = signedIn("time-admin", "10.50.0.9", StaffRole.ADMIN)
        for (minutes in listOf(0, 43_201)) {
            val row = mapOf(
                "serviceId" to setup.first,
                "priceRub" to 1000,
                "durationMinutes" to minutes,
                "version" to null,
            )
            val answer = boss.put("/api/v1/admin/models/$alpha/tariffs", mapOf("rows" to listOf(row)))
            assertEquals(400, answer.status, answer.body)
            val fields = answer.json!!["fields"]
            assertTrue(fields.has("rows[0].durationMinutes"), answer.body)
            assertEquals(messages.get(Metadata.Errors.DURATION_RANGE), fields["rows[0].durationMinutes"].asString())
        }
    }

    @Test
    fun `a price saved after the check makes apply stale and nothing is applied`() {
        val setup = brandWith(mapOf("Alpha 1" to listOf(1000, 500)))
        val alpha = setup.ids.getValue("Alpha 1")
        val bytes = book().use { book ->
            val phones = book.getSheet(phonesTitle)
            val column = phones.column(serviceName(alpha, setup.first))
            phones.row(setup.brand, "Alpha 1").getCell(column).setCellValue(3000.0)
            book.bytes()
        }
        val report = sheet.check(bytes)
        val second = admin.tariffs(alpha).rows.first { it.serviceId == setup.second }
        admin.saveTariffs(alpha, TariffUpdate(listOf(TariffRowInput(setup.second, 600, false, null, second.version))))

        val e = runCatching { sheet.apply(bytes, report.revision) }.exceptionOrNull() as ApiException
        assertEquals(CommonMetadata.Errors.STALE, e.code)
        assertEquals(1000, price(alpha, setup.first))
    }

    @Test
    fun `the most repaired sheet sets the order on the site`() {
        val before = admin.favorites()
        try {
            val bytes = book().use { book ->
                val list = book.getSheet(favoritesTitle)
                val a = cellText(list.getRow(1).getCell(0))
                val b = cellText(list.getRow(2).getCell(0))
                list.getRow(1).getCell(0).setCellValue(b)
                list.getRow(2).getCell(0).setCellValue(a)
                book.bytes()
            }
            val report = sheet.check(bytes)
            assertNotNull(report.favorites)
            val applied = sheet.apply(bytes, report.revision)
            assertTrue(applied.favorites)
            val after = admin.favorites().map { it.modelId }
            assertEquals(listOf(before[1].modelId, before[0].modelId) + before.drop(2).map { it.modelId }, after)
        } finally {
            admin.saveFavorites(before.map { it.modelId })
        }
    }

    @Test
    fun `only an administrator downloads the sheet`() {
        val path = "/api/v1/admin/prices/sheet"
        assertEquals(403, signedIn("sheet-seller", "10.50.0.1", StaffRole.SELLER).get(path).status)
        assertEquals(403, signedIn("sheet-master", "10.50.0.2", StaffRole.MASTER).get(path).status)
        val download = signedIn("sheet-admin", "10.50.0.3", StaffRole.ADMIN).get(path)
        assertEquals(200, download.status)
        assertEquals(Metadata.Sheet.CONTENT_TYPE, download.header("Content-Type"))
        assertTrue(download.header("Content-Disposition")!!.contains(Metadata.Sheet.FILE_NAME))
    }

    private companion object {
        /** The battery service of the old site price list. */
        const val BATTERY = "\u0417\u0430\u043c\u0435\u043d\u0430 \u0430\u043a\u043a\u0443\u043c\u0443\u043b\u044f\u0442\u043e\u0440\u0430"
    }
}
