package ru.lcdmaster

import java.sql.Connection
import java.sql.DriverManager
import java.time.Instant
import javax.sql.DataSource
import liquibase.Contexts
import liquibase.LabelExpression
import liquibase.Liquibase
import liquibase.database.DatabaseFactory
import liquibase.database.jvm.JdbcConnection
import liquibase.resource.ClassLoaderResourceAccessor
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.jdbc.DataSourceUnwrapper
import com.zaxxer.hikari.HikariDataSource
import ru.lcdmaster.support.IntegrationTest

/** Accounts made before roles existed (add-site-v1) become administrators after changelog 006. */
class RolesMigrationTest : IntegrationTest() {
    @Autowired lateinit var dataSource: DataSource

    private fun migrate(connection: Connection, changelog: String) {
        val database = DatabaseFactory.getInstance().findCorrectDatabaseImplementation(JdbcConnection(connection))
        Liquibase(changelog, ClassLoaderResourceAccessor(), database).update(Contexts("schema"), LabelExpression())
    }

    @Test
    fun `existing accounts get the admin role`() {
        val hikari = DataSourceUnwrapper.unwrap(dataSource, HikariDataSource::class.java)!!
        dataSource.connection.use { it.createStatement().execute("create database roles_migration") }
        val url = hikari.jdbcUrl.substringBeforeLast('/') + "/roles_migration"
        DriverManager.getConnection(url, hikari.username, hikari.password).use { connection ->
            migrate(connection, "db/before-roles.yaml")
            connection.prepareStatement(
                "insert into account (username, password_hash, created_at, password_changed_at) values (?, ?, ?, ?)",
            ).use { insert ->
                val now = java.sql.Timestamp.from(Instant.now())
                insert.setString(1, "old-admin")
                insert.setString(2, "HASH")
                insert.setTimestamp(3, now)
                insert.setTimestamp(4, now)
                insert.executeUpdate()
            }
            migrate(connection, "db/changelog/db.changelog-master.yaml")
            connection.createStatement().use { query ->
                val rows = query.executeQuery(
                    "select a.full_name, a.must_change_password, r.role " +
                        "from account a join account_role r on r.account_id = a.id",
                )
                rows.next()
                assertEquals("old-admin", rows.getString(1))
                assertEquals(false, rows.getBoolean(2))
                assertEquals("ADMIN", rows.getString(3))
                assertEquals(false, rows.next())
            }
        }
    }
}
