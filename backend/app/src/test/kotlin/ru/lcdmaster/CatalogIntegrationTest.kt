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
import ru.lcdmaster.catalog.service.BrandPriceService
import ru.lcdmaster.catalog.service.CatalogAdminService
import ru.lcdmaster.catalog.dto.GridCellInput
import ru.lcdmaster.catalog.dto.GridUpdate
import ru.lcdmaster.catalog.entity.DeviceModel
import ru.lcdmaster.common.entity.DeviceType
import ru.lcdmaster.catalog.service.PublicCatalogService
import ru.lcdmaster.catalog.dto.TariffRowInput
import ru.lcdmaster.catalog.dto.TariffUpdate
import ru.lcdmaster.common.error.ApiException
import ru.lcdmaster.support.IntegrationTest
import ru.lcdmaster.common.Metadata

class CatalogIntegrationTest : IntegrationTest() {
    @Autowired lateinit var publicCatalog: PublicCatalogService
    @Autowired lateinit var admin: CatalogAdminService
    @Autowired lateinit var grid: BrandPriceService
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
    fun `liquibase creates schema and the starting catalog that hibernate validates`() {
        // The context started with ddl-auto=validate, so the schema matches the entities.
        // Old site prices (changelog 014): the first phone service is the screen, "from" its cheapest kind.
        val catalog = publicCatalog.catalog()
        assertTrue(catalog.models.size > 40)
        assertEquals("apple-iphone-13", catalog.favorites.first())
        val view = publicCatalog.prices("apple-iphone-13")
        assertEquals(5490, view.services[0].priceRub)
        assertTrue(view.services[0].fromPrice)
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
        admin.saveTariffs(id, TariffUpdate(listOf(TariffRowInput(screen.serviceId, 7777, false, null, screen.version))))
        val rowB = tabB.rows.first { it.serviceId == screen.serviceId }
        val e = runCatching {
            admin.saveTariffs(id, TariffUpdate(listOf(TariffRowInput(rowB.serviceId, 1111, false, null, rowB.version))))
        }.exceptionOrNull()
        assertEquals(Metadata.Errors.STALE, (e as ApiException).code)
        val after = admin.tariffs(id).rows.first { it.serviceId == screen.serviceId }
        assertEquals(7777, after.priceRub)
    }

    @Test
    fun `rerunning liquibase does not overwrite admin changes`() {
        val id = models.findBySlugAndVisibleTrueAndBrandVisibleTrue("apple-iphone-15")!!.id!!
        val row = admin.tariffs(id).rows[3]
        admin.saveTariffs(id, TariffUpdate(listOf(TariffRowInput(row.serviceId, 5555, false, 90, row.version))))
        liquibase.afterPropertiesSet()
        val after = admin.tariffs(id).rows.first { it.serviceId == row.serviceId }
        assertEquals(5555, after.priceRub)
        assertEquals(90, after.durationMinutes)
    }

    @Test
    fun `brand grid has a table per device type and loads in a fixed number of queries`() {
        val samsung = models.findBySlugAndVisibleTrueAndBrandVisibleTrue("samsung-galaxy-a55")!!.brand
        models.saveAndFlush(DeviceModel(samsung, DeviceType.TABLET, "Galaxy Tab S9", "samsung-galaxy-tab-s9-grid"))
        val view = grid.grid(samsung.id!!)
        assertEquals(listOf(DeviceType.PHONE, DeviceType.TABLET, DeviceType.LAPTOP), view.groups.map { it.deviceType })
        val phoneServices = view.groups[0].services.map { it.id }.toSet()
        assertTrue(view.groups[1].services.none { it.id in phoneServices }, "tablet services differ")
        assertTrue(view.groups[0].models.size > 3)
        // Brand, models, prices, services: the count does not grow with the number of models.
        assertTrue(statements { grid.grid(samsung.id!!) } <= 5, "grid")
    }

    @Test
    fun `brand grid saves all cells or none`() {
        val apple = models.findBySlugAndVisibleTrueAndBrandVisibleTrue("apple-iphone-14")!!.brand.id!!
        val before = grid.grid(apple).groups.first()
        val a = before.models[0]
        val b = before.models[1]
        val service = before.services[1].id
        val cellA = a.cells[1]
        val cellB = b.cells[1]
        // Someone saves model B on its own page after the grid was opened.
        admin.saveTariffs(b.id, TariffUpdate(listOf(TariffRowInput(service, 4321, false, null, cellB.version))))
        val e = runCatching {
            grid.save(apple, GridUpdate(listOf(
                GridCellInput(a.id, service, 1111, false, cellA.version),
                GridCellInput(b.id, service, 2222, false, cellB.version),
            )))
        }.exceptionOrNull()
        assertEquals(Metadata.Errors.STALE, (e as ApiException).code)
        val after = grid.grid(apple).groups.first()
        assertEquals(cellA.priceRub, after.models[0].cells[1].priceRub, "first cell not saved either")
        assertEquals(4321, after.models[1].cells[1].priceRub)

        val fresh = after.models[0].cells[1]
        grid.save(apple, GridUpdate(listOf(GridCellInput(a.id, service, 1111, false, fresh.version))))
        val saved = grid.grid(apple).groups.first().models[0].cells[1]
        assertEquals(1111, saved.priceRub)
    }
}
