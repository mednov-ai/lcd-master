package ru.lcdmaster

import javax.sql.DataSource
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import ru.lcdmaster.support.IntegrationTest

/** Changelog 023 writes the full address of both points with the city and the district (site-contact-master). */
class PointAddressMigrationTest : IntegrationTest() {
    @Autowired lateinit var dataSource: DataSource

    private fun addresses(): List<String> = dataSource.connection.use { c ->
        c.createStatement().use { s ->
            val rs = s.executeQuery("select address from shop_point order by position")
            val found = mutableListOf<String>()
            while (rs.next()) found.add(rs.getString(1))
            found
        }
    }

    @Test
    fun `both points have the city and the district`() {
        assertEquals(listOf(WORKSHOP, KIOSK), addresses())
    }

    private companion object {
        /** "g. Khimki, mkr. Levoberezhny, ul. Sovkhoznaya, 18". */
        const val WORKSHOP = "\u0433. \u0425\u0438\u043c\u043a\u0438, \u043c\u043a\u0440. " +
            "\u041b\u0435\u0432\u043e\u0431\u0435\u0440\u0435\u0436\u043d\u044b\u0439, " +
            "\u0443\u043b. \u0421\u043e\u0432\u0445\u043e\u0437\u043d\u0430\u044f, 18"
        const val KIOSK = "\u0433. \u0425\u0438\u043c\u043a\u0438, \u043c\u043a\u0440. " +
            "\u041b\u0435\u0432\u043e\u0431\u0435\u0440\u0435\u0436\u043d\u044b\u0439, " +
            "\u0443\u043b. \u0421\u043e\u0432\u0445\u043e\u0437\u043d\u0430\u044f, 4, \u0441\u0442\u0440. 1 " +
            "(\u0441\u0442\u043e\u0439\u043a\u0430 \u0432 \u0433\u0430\u043b\u0435\u0440\u0435\u0435 \u0443 " +
            "\u00ab\u041f\u044f\u0442\u0451\u0440\u043e\u0447\u043a\u0438\u00bb)"
    }
}
