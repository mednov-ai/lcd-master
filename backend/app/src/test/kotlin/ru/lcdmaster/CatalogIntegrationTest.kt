package ru.lcdmaster

import jakarta.persistence.EntityManagerFactory
import liquibase.integration.spring.SpringLiquibase
import org.hibernate.SessionFactory
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import ru.lcdmaster.catalog.repo.DeviceModelRepository
import ru.lcdmaster.catalog.repo.ModelPriceRepository
import ru.lcdmaster.catalog.repo.RepairServiceRepository
import ru.lcdmaster.catalog.service.CatalogAdminService
import ru.lcdmaster.catalog.service.PublicCatalogService
import ru.lcdmaster.catalog.dto.TariffRowInput
import ru.lcdmaster.catalog.dto.TariffUpdate
import ru.lcdmaster.common.error.ApiException
import ru.lcdmaster.support.IntegrationTest
import ru.lcdmaster.common.Metadata

class CatalogIntegrationTest : IntegrationTest() {
    @Autowired lateinit var publicCatalog: PublicCatalogService
    @Autowired lateinit var admin: CatalogAdminService
    @Autowired lateinit var models: DeviceModelRepository
    @Autowired lateinit var services: RepairServiceRepository
    @Autowired lateinit var prices: ModelPriceRepository
    @Autowired lateinit var emf: EntityManagerFactory
    @Autowired lateinit var liquibase: SpringLiquibase

    private fun statements(block: () -> Unit): Long {
        val stats = emf.unwrap(SessionFactory::class.java).statistics
        stats.clear()
        block()
        return stats.prepareStatementCount
    }

    @Test
    fun `liquibase creates schema and demo catalog that hibernate validates`() {
        // The context started with ddl-auto=validate, so the schema matches the entities.
        // Seeded phone services sorted by position: 0 diagnostics, 1 screen, 3 battery.
        val catalog = publicCatalog.catalog()
        assertTrue(catalog.models.size > 40)
        assertEquals("apple-iphone-13", catalog.favorites.first())
        val view = publicCatalog.prices("apple-iphone-13")
        assertTrue(view.demo)
        assertEquals(0, view.services[0].priceRub)
    }

    @Test
    fun `public catalog and prices load without n+1 queries`() {
        assertTrue(statements { publicCatalog.catalog() } <= 4, "catalog")
        assertTrue(statements { publicCatalog.prices("samsung-galaxy-a55") } <= 4, "prices")
        val id = models.findBySlugAndVisibleTrueAndBrandVisibleTrue("samsung-galaxy-a55")!!.id!!
        assertTrue(statements { admin.tariffs(id) } <= 4, "tariffs")
    }

    @Test
    fun `second tab saving stale tariffs gets conflict and first change survives`() {
        val id = models.findBySlugAndVisibleTrueAndBrandVisibleTrue("xiaomi-redmi-note-13")!!.id!!
        val tabA = admin.tariffs(id)
        val tabB = admin.tariffs(id)
        val screen = tabA.rows[1]
        admin.saveTariffs(id, TariffUpdate(listOf(TariffRowInput(screen.serviceId, 7777, null, null, screen.version))))
        val rowB = tabB.rows.first { it.serviceId == screen.serviceId }
        val e = runCatching {
            admin.saveTariffs(id, TariffUpdate(listOf(TariffRowInput(rowB.serviceId, 1111, null, null, rowB.version))))
        }.exceptionOrNull()
        assertEquals(Metadata.Errors.STALE, (e as ApiException).code)
        val after = admin.tariffs(id).rows.first { it.serviceId == screen.serviceId }
        assertEquals(7777, after.priceRub)
        assertEquals(false, after.demo)
    }

    @Test
    fun `rerunning liquibase does not overwrite admin changes`() {
        val id = models.findBySlugAndVisibleTrueAndBrandVisibleTrue("apple-iphone-15")!!.id!!
        val row = admin.tariffs(id).rows[3]
        admin.saveTariffs(id, TariffUpdate(listOf(TariffRowInput(row.serviceId, 5555, "1 h", null, row.version))))
        liquibase.afterPropertiesSet()
        val after = admin.tariffs(id).rows.first { it.serviceId == row.serviceId }
        assertEquals(5555, after.priceRub)
        assertEquals("1 h", after.durationText)
    }
}
