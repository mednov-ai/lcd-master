package ru.lcdmaster

import javax.sql.DataSource
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import ru.lcdmaster.support.IntegrationTest

/** Changelog 013 adds the "from" mark to prices, request items and order items; nothing is marked by it. */
class FromPriceMigrationTest : IntegrationTest() {
    @Autowired lateinit var dataSource: DataSource

    private fun scalar(sql: String): String = dataSource.connection.use { c ->
        c.createStatement().use { s ->
            val rs = s.executeQuery(sql)
            rs.next()
            rs.getString(1)
        }
    }

    @Test
    fun `the from mark is a not null column of prices, request items and order items`() {
        for (table in listOf("model_price", "repair_request_item", "repair_order_item")) {
            val nullable = scalar(
                "select is_nullable from information_schema.columns " +
                    "where table_name = '$table' and column_name = 'from_price'",
            )
            assertEquals("NO", nullable, table)
        }
    }
}
