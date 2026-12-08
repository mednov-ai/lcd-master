package ru.lcdmaster

import java.sql.Connection
import java.sql.DriverManager
import javax.sql.DataSource
import com.zaxxer.hikari.HikariDataSource
import liquibase.Contexts
import liquibase.LabelExpression
import liquibase.Liquibase
import liquibase.database.DatabaseFactory
import liquibase.database.jvm.JdbcConnection
import liquibase.exception.LiquibaseException
import liquibase.resource.ClassLoaderResourceAccessor
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.jdbc.DataSourceUnwrapper
import ru.lcdmaster.support.IntegrationTest

/**
 * Changelog 012 drops the demo mark and turns the text repair time into minutes. Prices survive; a database
 * with a text time stops the change before anything is dropped.
 */
class DemoOffMigrationTest : IntegrationTest() {
    @Autowired lateinit var dataSource: DataSource

    private val prices = "select b.name, m.name, s.name, p.price_rub from model_price p " +
        "join device_model m on m.id = p.model_id join brand b on b.id = m.brand_id " +
        "join repair_service s on s.id = p.service_id"

    /** The master changelog runs without demo-seed: 014 replaces the prices and is checked by OldSitePricesTest. */
    private fun migrate(connection: Connection, changelog: String, contexts: String = "schema,demo-seed") {
        val database = DatabaseFactory.getInstance().findCorrectDatabaseImplementation(JdbcConnection(connection))
        val liquibase = Liquibase(changelog, ClassLoaderResourceAccessor(), database)
        liquibase.update(Contexts(contexts), LabelExpression())
    }

    private fun rows(connection: Connection, sql: String): List<String> {
        val result = mutableListOf<String>()
        connection.createStatement().use { statement ->
            val rs = statement.executeQuery(sql)
            val columns = rs.metaData.columnCount
            while (rs.next()) {
                val values = mutableListOf<String?>()
                for (i in 1..columns) values.add(rs.getString(i))
                result.add(values.joinToString("|"))
            }
        }
        return result.sorted()
    }

    private fun columns(connection: Connection): List<String> = rows(
        connection,
        "select column_name from information_schema.columns where table_name = 'model_price'",
    )

    private fun <T> onNewDatabase(name: String, block: (Connection) -> T): T {
        val hikari = DataSourceUnwrapper.unwrap(dataSource, HikariDataSource::class.java)!!
        dataSource.connection.use { it.createStatement().execute("create database $name") }
        val url = hikari.jdbcUrl.substringBeforeLast('/') + "/" + name
        return DriverManager.getConnection(url, hikari.username, hikari.password).use(block)
    }

    @Test
    fun `prices survive, demo and the text time are gone, minutes are there`() {
        onNewDatabase("demo_off") { connection ->
            migrate(connection, "db/before-demo-off.yaml")
            val before = rows(connection, prices)
            migrate(connection, "db/changelog/db.changelog-master.yaml", "schema")
            assertTrue(before.isNotEmpty())
            assertEquals(before, rows(connection, prices))
            val after = columns(connection)
            assertTrue("duration_minutes" in after, after.toString())
            assertTrue("demo" !in after && "duration_text" !in after, after.toString())
        }
    }

    @Test
    fun `a text time stops the change and nothing is dropped`() {
        onNewDatabase("demo_off_halt") { connection ->
            migrate(connection, "db/before-demo-off.yaml")
            connection.createStatement().use {
                it.execute("update model_price set duration_text = '1 hour' where price_rub is not null")
            }
            assertThrows<LiquibaseException> { migrate(connection, "db/changelog/db.changelog-master.yaml", "schema") }
            val after = columns(connection)
            assertTrue("demo" in after && "duration_text" in after, after.toString())
        }
    }
}
