package ru.lcdmaster

import javax.sql.DataSource
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import ru.lcdmaster.support.IntegrationTest

/**
 * Changelog 014 (context demo-seed) replaces the starting prices with the old site lcd-master.ru prices.
 * Expected values come from tools/old-site-prices/report.md.
 */
class OldSitePricesTest : IntegrationTest() {
    @Autowired lateinit var dataSource: DataSource

    private fun rows(sql: String): List<List<String?>> = dataSource.connection.use { c ->
        c.createStatement().use { s ->
            val rs = s.executeQuery(sql)
            val found = mutableListOf<List<String?>>()
            while (rs.next()) found.add((1..rs.metaData.columnCount).map { rs.getString(it) })
            found
        }
    }

    private fun price(slug: String, service: String): List<String?>? = rows(
        "select p.price_rub, p.from_price from model_price p " +
            "join device_model m on m.id = p.model_id join repair_service s on s.id = p.service_id " +
            "where m.slug = '$slug' and s.name = '$service'",
    ).singleOrNull()

    @Test
    fun `iPhone 13 has an exact battery price and a from screen price`() {
        assertEquals(listOf("4490", "f"), price("apple-iphone-13", BATTERY))
        assertEquals(listOf("5490", "t"), price("apple-iphone-13", DISPLAY))
    }

    @Test
    fun `a Samsung series price is the price of every model of the series`() {
        assertEquals(listOf("2490", "t"), price("samsung-galaxy-a55", GLASS))
        assertEquals(price("samsung-galaxy-a55", GLASS), price("samsung-galaxy-a15", GLASS))
    }

    @Test
    fun `a model the old site has no prices for stays without prices`() {
        val count = rows(
            "select count(*) from model_price p join device_model m on m.id = p.model_id " +
                "where m.slug = 'apple-iphone-16e'",
        )
        assertEquals("0", count.single().single())
    }

    @Test
    fun `the Asus laptop is a model of its own with laptop services`() {
        val model = rows("select device_type, name from device_model where slug = 'asus-noutbuk'").single()
        assertEquals(listOf("LAPTOP", LAPTOP), model)
        assertEquals(listOf("1990", "t"), price("asus-noutbuk", CLEANING))
    }

    @Test
    fun `diagnostics is hidden`() {
        val visible = rows("select visible from repair_service where device_type = 'PHONE' and name = '$DIAGNOSTICS'")
        assertEquals("f", visible.single().single())
    }

    @Test
    fun `most repaired models stay as they were`() {
        val slugs = rows(
            "select m.slug from favorite_model f join device_model m on m.id = f.model_id order by f.position",
        ).map { it.single() }
        assertEquals(
            listOf(
                "apple-iphone-13",
                "apple-iphone-11",
                "apple-iphone-14-pro",
                "apple-iphone-15",
                "samsung-galaxy-a55",
                "xiaomi-redmi-note-13",
            ),
            slugs,
        )
    }

    private companion object {
        const val REPLACE = "\u0417\u0430\u043c\u0435\u043d\u0430 "
        const val DISPLAY = REPLACE + "\u0434\u0438\u0441\u043f\u043b\u0435\u044f"
        const val BATTERY = REPLACE + "\u0430\u043a\u043a\u0443\u043c\u0443\u043b\u044f\u0442\u043e\u0440\u0430"
        const val GLASS = REPLACE + "\u0441\u0442\u0435\u043a\u043b\u0430 \u0434\u0438\u0441\u043f\u043b\u0435\u044f"
        const val DIAGNOSTICS = "\u0414\u0438\u0430\u0433\u043d\u043e\u0441\u0442\u0438\u043a\u0430"
        const val LAPTOP = "\u041d\u043e\u0443\u0442\u0431\u0443\u043a"
        const val CLEANING = "\u0427\u0438\u0441\u0442\u043a\u0430 \u0438 " +
            "\u0437\u0430\u043c\u0435\u043d\u0430 \u0442\u0435\u0440\u043c\u043e\u043f\u0430\u0441\u0442\u044b"
    }
}
