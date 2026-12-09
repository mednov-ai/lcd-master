package ru.lcdmaster

import javax.sql.DataSource
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import ru.lcdmaster.support.IntegrationTest

/** Changelog 015 adds the symptom of a service and fills it for five phone services (context demo-seed). */
class ServiceSymptomMigrationTest : IntegrationTest() {
    @Autowired lateinit var dataSource: DataSource

    private fun scalar(sql: String): String? = dataSource.connection.use { c ->
        c.createStatement().use { s ->
            val rs = s.executeQuery(sql)
            rs.next()
            rs.getString(1)
        }
    }

    @Test
    fun `the symptom is an optional short text`() {
        val column = "from information_schema.columns where table_name = 'repair_service' and column_name = 'symptom'"
        assertEquals("YES", scalar("select is_nullable $column"))
        assertEquals("24", scalar("select character_maximum_length $column"))
    }

    @Test
    fun `five phone services have a symptom, the screen one is a broken screen`() {
        val withSymptom = "select count(*) from repair_service where symptom is not null"
        assertEquals("5", scalar("$withSymptom and device_type = 'PHONE'"))
        assertEquals("0", scalar("$withSymptom and device_type <> 'PHONE'"))
        assertEquals(
            BROKEN_SCREEN,
            scalar("select symptom from repair_service where device_type = 'PHONE' and name = '$DISPLAY'"),
        )
    }

    private companion object {
        const val DISPLAY = "\u0417\u0430\u043c\u0435\u043d\u0430 \u0434\u0438\u0441\u043f\u043b\u0435\u044f"
        const val BROKEN_SCREEN = "\u0420\u0430\u0437\u0431\u0438\u0442 \u044d\u043a\u0440\u0430\u043d"
    }
}
