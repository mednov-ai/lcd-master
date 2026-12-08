package ru.lcdmaster.catalog

import io.mockk.every
import io.mockk.mockk
import io.mockk.verify
import java.util.Optional
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Nested
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import ru.lcdmaster.catalog.dto.GridCellInput
import ru.lcdmaster.catalog.dto.GridUpdate
import ru.lcdmaster.catalog.entity.Brand
import ru.lcdmaster.catalog.entity.DeviceModel
import ru.lcdmaster.catalog.entity.ModelPrice
import ru.lcdmaster.catalog.entity.RepairService
import ru.lcdmaster.catalog.repo.BrandRepository
import ru.lcdmaster.catalog.repo.DeviceModelRepository
import ru.lcdmaster.catalog.repo.ModelPriceRepository
import ru.lcdmaster.catalog.repo.RepairServiceRepository
import ru.lcdmaster.catalog.service.BrandPriceService
import ru.lcdmaster.catalog.service.PriceCell
import ru.lcdmaster.catalog.service.PriceWriter
import ru.lcdmaster.common.entity.DeviceType
import ru.lcdmaster.common.error.ApiException
import ru.lcdmaster.common.Metadata as CommonMetadata

class BrandPriceServiceTest {
    private val brands = mockk<BrandRepository>(relaxed = true)
    private val models = mockk<DeviceModelRepository>(relaxed = true)
    private val services = mockk<RepairServiceRepository>(relaxed = true)
    private val prices = mockk<ModelPriceRepository>(relaxed = true)
    private val writer = PriceWriter(prices)
    private val grid = BrandPriceService(brands, models, services, prices, writer)

    private val apple = Brand("Apple").apply { id = uid(1) }
    private val phone = DeviceModel(apple, DeviceType.PHONE, "iPhone 13", "apple-iphone-13").apply { id = uid(1) }
    private val tablet = DeviceModel(apple, DeviceType.TABLET, "iPad Air", "apple-ipad-air").apply { id = uid(2) }
    private val screen = RepairService(DeviceType.PHONE, "Screen").apply { id = uid(1) }
    private val hidden = RepairService(DeviceType.PHONE, "Old", visible = false).apply { id = uid(2) }
    private val glass = RepairService(DeviceType.TABLET, "Glass").apply { id = uid(3) }

    init {
        every { prices.save(any<ModelPrice>()) } answers { firstArg() }
        every { brands.findById(uid(1)) } returns Optional.of(apple)
        every { brands.existsById(uid(1)) } returns true
        every { models.findAllByBrandIdOrderBySortAscNameAsc(uid(1)) } returns listOf(phone, tablet)
        every { services.findAllByDeviceTypeInOrderBySortAscNameAsc(any()) } returns listOf(screen, hidden, glass)
    }

    private fun stored(vararg rows: ModelPrice) {
        every { prices.findAllByModelIdIn(any()) } returns rows.toList()
    }

    private fun save(vararg cells: GridCellInput) = grid.save(uid(1), GridUpdate(cells.toList()))

    @Nested
    inner class Reading {
        @Test
        fun `a table per device type with only its visible services`() {
            stored(ModelPrice(phone, screen, 4990).apply { version = 3 })
            val view = grid.grid(uid(1))
            assertEquals(listOf(DeviceType.PHONE, DeviceType.TABLET), view.groups.map { it.deviceType })
            val phones = view.groups[0]
            assertEquals(listOf("Screen"), phones.services.map { it.name })
            val cell = phones.models.single().cells.single()
            assertEquals(4990, cell.priceRub)
            assertEquals(3L, cell.version)
            assertEquals(listOf("Glass"), view.groups[1].services.map { it.name })
            assertEquals(null, view.groups[1].models.single().cells.single().version)
        }
    }

    @Nested
    inner class Saving {
        @Test
        fun `a new price keeps the repair time`() {
            val price = ModelPrice(phone, screen, 3000, false, 90).apply { version = 2 }
            stored(price)
            save(GridCellInput(uid(1), uid(1), 4990, false, 2))
            assertEquals(4990, price.priceRub)
            assertEquals(90, price.durationMinutes)
        }

        @Test
        fun `a cell without a stored row creates one`() {
            stored()
            save(GridCellInput(uid(2), uid(3), 2500, false, null))
            verify { prices.save(match { it.priceRub == 2500 && it.model === tablet && it.service === glass }) }
        }

        @Test
        fun `one stale cell fails the whole save`() {
            stored(ModelPrice(phone, screen, 3000).apply { version = 5 })
            val e = assertThrows<ApiException> { save(GridCellInput(uid(1), uid(1), 4990, false, 4)) }
            assertEquals(CommonMetadata.Errors.STALE, e.code)
        }

        @Test
        fun `a model of another brand is refused at its cell`() {
            stored()
            val e = assertThrows<ApiException> { save(GridCellInput(uid(9), uid(1), 100, false, null)) }
            assertEquals(Metadata.Errors.GRID_MODEL_OTHER_BRAND, e.code)
            assertEquals(setOf("cells[0].modelId"), e.fields.keys)
        }

        @Test
        fun `a service of another device type is refused`() {
            stored()
            val e = assertThrows<ApiException> { save(GridCellInput(uid(1), uid(3), 100, false, null)) }
            assertEquals(Metadata.Errors.GRID_SERVICE_OTHER_TYPE, e.code)
        }

        @Test
        fun `the same cell twice is refused`() {
            stored()
            val e = assertThrows<ApiException> {
                save(GridCellInput(uid(1), uid(1), 100, false, null), GridCellInput(uid(1), uid(1), 200, false, null))
            }
            assertEquals(Metadata.Errors.GRID_DUPLICATE_CELL, e.code)
            assertEquals(setOf("cells[1].serviceId"), e.fields.keys)
        }
    }

    @Nested
    inner class Writer {
        @Test
        fun `the price and the repair time are written, an unchanged cell is left alone`() {
            val changed = ModelPrice(phone, screen, 3000).apply { version = 1 }
            writer.write(phone, screen, changed, PriceCell(3500, false, 30, 1))
            assertEquals(3500, changed.priceRub)
            assertEquals(30, changed.durationMinutes)
            val same = ModelPrice(phone, screen, 3000, false, 30).apply { version = 1 }
            writer.write(phone, screen, same, PriceCell(3000, false, 30, 1))
            assertEquals(30, same.durationMinutes)
        }

        @Test
        fun `the from mark is written with the price and dropped with it`() {
            val price = ModelPrice(phone, screen, 3000).apply { version = 1 }
            writer.write(phone, screen, price, PriceCell(3000, true, null, 1))
            assertTrue(price.fromPrice)
            writer.write(phone, screen, price, PriceCell(null, true, null, 1))
            assertEquals(null, price.priceRub)
            assertFalse(price.fromPrice)
        }

        @Test
        fun `an empty new cell creates no row`() {
            writer.write(phone, screen, null, PriceCell(null, false, null, null))
            verify(exactly = 0) { prices.save(any()) }
        }

        @Test
        fun `a version that does not match is stale`() {
            val price = ModelPrice(phone, screen, 3000).apply { version = 7 }
            val e = assertThrows<ApiException> { writer.write(phone, screen, price, PriceCell(1, false, null, 6)) }
            assertEquals(CommonMetadata.Errors.STALE, e.code)
        }

        @Test
        fun `a cell that appeared meanwhile is stale too`() {
            val e = assertThrows<ApiException> { writer.write(phone, screen, null, PriceCell(1, false, null, 0)) }
            assertEquals(CommonMetadata.Errors.STALE, e.code)
        }
    }
}
