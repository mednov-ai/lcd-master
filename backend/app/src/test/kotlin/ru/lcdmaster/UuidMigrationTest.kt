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
import liquibase.resource.ClassLoaderResourceAccessor
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.jdbc.DataSourceUnwrapper
import ru.lcdmaster.support.IntegrationTest

/**
 * Changelog 007 turns integer keys into UUIDs on a filled database: every link between rows must survive.
 * The checks read rows through joins, so the same queries work before and after the change of key type.
 */
class UuidMigrationTest : IntegrationTest() {
    @Autowired lateinit var dataSource: DataSource

    private val checks = mapOf(
        "prices" to "select b.name, m.name, s.name, p.price_rub from model_price p " +
            "join device_model m on m.id = p.model_id join brand b on b.id = m.brand_id " +
            "join repair_service s on s.id = p.service_id",
        "aliases" to "select m.slug, a.alias from model_alias a join device_model m on m.id = a.model_id",
        "favorites" to "select m.slug, f.position from favorite_model f join device_model m on m.id = f.model_id",
        "requests" to "select r.phone, m.slug, i.service_name, s.name, i.price_rub from repair_request r " +
            "left join device_model m on m.id = r.model_id join repair_request_item i on i.request_id = r.id " +
            "left join repair_service s on s.id = i.service_id",
        "roles" to "select a.username, r.role from account a join account_role r on r.account_id = a.id",
        "reviews" to "select external_key, author from review",
        "attempts" to "select attempt_key from auth_attempt",
    )

    private fun migrate(connection: Connection, changelog: String, contexts: String) {
        val database = DatabaseFactory.getInstance().findCorrectDatabaseImplementation(JdbcConnection(connection))
        Liquibase(changelog, ClassLoaderResourceAccessor(), database).update(Contexts(contexts), LabelExpression())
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

    private fun fill(connection: Connection) {
        val sql = listOf(
            "insert into repair_request " +
                "(status, customer_name, phone, model_id, model_name, created_at, status_changed_at) " +
                "select 'NEW', 'Petr', '+79161234567', id, name, now(), now() " +
                "from device_model where slug = 'apple-iphone-13'",
            "insert into repair_request_item (request_id, service_id, service_name, price_rub, position) " +
                "select r.id, s.id, s.name, 4990, 0 from repair_request r, repair_service s where s.sort = 10",
            "insert into repair_request (status, phone, created_at, status_changed_at) " +
                "values ('NEW', '+79160000000', now(), now())",
            "insert into repair_request_item (request_id, service_id, service_name, position) " +
                "select max(id), null, 'Gone', 0 from repair_request",
            "insert into account (username, password_hash, created_at, password_changed_at, full_name) " +
                "values ('anna', 'HASH', now(), now(), 'Anna')",
            "insert into account_role (account_id, role) select id, 'SELLER' from account where username = 'anna'",
            "insert into account_role (account_id, role) select id, 'MASTER' from account where username = 'anna'",
            "insert into review (org_id, external_key, author, review_date, text, stars, fetched_at) " +
                "values ('111', 'k1', 'Ivan', current_date, 't', 5.0, now())",
            "insert into auth_attempt (attempt_key, attempted_at) values ('anna', now())",
        )
        connection.createStatement().use { statement -> for (line in sql) statement.execute(line) }
    }

    @Test
    fun `links between rows survive the change to uuid keys`() {
        val hikari = DataSourceUnwrapper.unwrap(dataSource, HikariDataSource::class.java)!!
        dataSource.connection.use { it.createStatement().execute("create database uuid_migration") }
        val url = hikari.jdbcUrl.substringBeforeLast('/') + "/uuid_migration"
        DriverManager.getConnection(url, hikari.username, hikari.password).use { connection ->
            migrate(connection, "db/before-uuid.yaml", "schema,demo-seed")
            fill(connection)
            val before = checks.mapValues { rows(connection, it.value) }
            // Without demo-seed: 014 replaces the prices and is checked by OldSitePricesTest.
            migrate(connection, "db/changelog/db.changelog-master.yaml", "schema")
            for ((name, sql) in checks) {
                assertTrue(before.getValue(name).isNotEmpty(), "No rows to compare: $name")
                assertEquals(before.getValue(name), rows(connection, sql), name)
            }
            val type = rows(
                connection,
                "select data_type from information_schema.columns where table_name = 'brand' and column_name = 'id'",
            )
            assertEquals(listOf("uuid"), type)
        }
    }
}
