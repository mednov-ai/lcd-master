package ru.lcdmaster

import javax.sql.DataSource
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import ru.lcdmaster.support.IntegrationTest

/** Changelog 024 adds the "one of" group of a service and puts the two screen repairs of phones in one (demo-seed). */
class ServiceChoiceGroupMigrationTest : IntegrationTest() {
    @Autowired lateinit var dataSource: DataSource

    private fun scalar(sql: String): String? = dataSource.connection.use { c ->
        c.createStatement().use { s ->
            val rs = s.executeQuery(sql)
            rs.next()
            rs.getString(1)
        }
    }

    @Test
    fun `the group is an optional short text`() {
        val column =
            "from information_schema.columns where table_name = 'repair_service' and column_name = 'choice_group'"
        assertEquals("YES", scalar("select is_nullable $column"))
        assertEquals("24", scalar("select character_maximum_length $column"))
    }

    @Test
    fun `the display and the display glass of phones share one group, nothing else has a group`() {
        val grouped = "select count(*) from repair_service where choice_group is not null"
        assertEquals("2", scalar(grouped))
        assertEquals("1", scalar(grouped.replace("count(*)", "count(distinct choice_group)")))
        val names = "device_type = 'PHONE' and name in ('$DISPLAY', '$DISPLAY_GLASS')"
        assertEquals("2", scalar("$grouped and $names"))
    }

    private companion object {
        const val DISPLAY = "\u0417\u0430\u043c\u0435\u043d\u0430 \u0434\u0438\u0441\u043f\u043b\u0435\u044f"
        const val DISPLAY_GLASS =
            "\u0417\u0430\u043c\u0435\u043d\u0430 \u0441\u0442\u0435\u043a\u043b\u0430 \u0434\u0438\u0441\u043f\u043b\u0435\u044f"
    }
}
