package ru.lcdmaster.catalog

import io.mockk.every
import io.mockk.mockk
import io.mockk.slot
import io.mockk.verify
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Nested
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.http.HttpStatus
import ru.lcdmaster.common.contract.ServiceUsage
import ru.lcdmaster.catalog.entity.Brand
import ru.lcdmaster.catalog.entity.DeviceModel
import ru.lcdmaster.catalog.entity.FavoriteModel
import ru.lcdmaster.catalog.entity.ModelPrice
import ru.lcdmaster.catalog.dto.ServiceInput
import ru.lcdmaster.catalog.entity.RepairService
import ru.lcdmaster.catalog.repo.BrandRepository
import ru.lcdmaster.catalog.repo.DeviceModelRepository
import ru.lcdmaster.catalog.repo.FavoriteModelRepository
import ru.lcdmaster.catalog.repo.ModelPriceRepository
import ru.lcdmaster.catalog.repo.RepairServiceRepository
import ru.lcdmaster.catalog.service.CatalogAdminService
import ru.lcdmaster.catalog.service.PublicCatalogService
import ru.lcdmaster.catalog.service.PriceWriter
import ru.lcdmaster.catalog.service.SearchWordService
import ru.lcdmaster.catalog.dto.BrandInput
import ru.lcdmaster.catalog.dto.ModelInput
import ru.lcdmaster.catalog.dto.TariffRowInput
import ru.lcdmaster.catalog.dto.TariffUpdate
import ru.lcdmaster.common.entity.DeviceType
import ru.lcdmaster.common.error.ApiException
import ru.lcdmaster.catalog.Metadata
import ru.lcdmaster.common.Metadata as CommonMetadata

class CatalogServicesTest {
    private val brands = mockk<BrandRepository>(relaxed = true)
    private val models = mockk<DeviceModelRepository>(relaxed = true)
    private val services = mockk<RepairServiceRepository>(relaxed = true)
    private val prices = mockk<ModelPriceRepository>(relaxed = true)
    private val favorites = mockk<FavoriteModelRepository>(relaxed = true)
    private val usage = mockk<ServiceUsage>()

    init {
        // A relaxed mock returns Object from generic save: return the saved entity explicitly.
        every { prices.save(any<ModelPrice>()) } answers { firstArg() }
        every { favorites.save(any<FavoriteModel>()) } answers { firstArg() }
    }

    private val searchWords = mockk<SearchWordService>(relaxed = true)

    private val public = PublicCatalogService(brands, models, services, prices, favorites, searchWords)
    private val admin = CatalogAdminService(
        brands, models, services, prices, favorites, PriceWriter(prices), listOf(usage), searchWords,
    )

    private fun brand(id: UUID, name: String, visible: Boolean = true) = Brand(name, visible = visible).apply { this.id = id }

    private fun model(id: UUID, brand: Brand, name: String, visible: Boolean = true) =
        DeviceModel(brand, DeviceType.PHONE, name, name.lowercase().replace(' ', '-'), visible = visible).apply { this.id = id }

    private fun service(id: UUID, name: String) = RepairService(DeviceType.PHONE, name).apply { this.id = id }

    @Nested
    inner class PublicCatalog {
        @Test
        fun `favorites keep configured order and skip hidden models`() {
            val apple = brand(uid(1), "Apple")
            val m13 = model(uid(1), apple, "iPhone 13")
            val m11 = model(uid(2), apple, "iPhone 11")
            val hidden = model(uid(3), apple, "iPhone X", visible = false)
            every { brands.findAllByVisibleTrueOrderBySortAscNameAsc() } returns listOf(apple)
            every { models.findAllByVisibleTrueAndBrandVisibleTrueOrderBySortAscNameAsc() } returns listOf(m13, m11)
            every { favorites.findAllByOrderByPositionAsc() } returns
                listOf(FavoriteModel(m11, 0), FavoriteModel(hidden, 1), FavoriteModel(m13, 2))

            val view = public.catalog()

            assertEquals(listOf("iphone-11", "iphone-13"), view.favorites)
            assertEquals(2, view.models.size)
        }

        @Test
        fun `service without price is shown as price on request, the repair time in minutes`() {
            val m = model(uid(1), brand(uid(1), "Apple"), "iPhone 13")
            val screen = service(uid(1), "Screen")
            val battery = service(uid(2), "Battery")
            every { models.findBySlugAndVisibleTrueAndBrandVisibleTrue("iphone-13") } returns m
            every { services.findAllByDeviceTypeAndVisibleTrueOrderBySortAscNameAsc(DeviceType.PHONE) } returns listOf(screen, battery)
            every { prices.findAllByModelId(uid(1)) } returns listOf(ModelPrice(m, screen, 4990, false, 30))

            val view = public.prices("iphone-13")

            assertEquals(4990, view.services[0].priceRub)
            assertEquals(30, view.services[0].durationMinutes)
            assertNull(view.services[1].priceRub)
            assertNull(view.services[1].durationMinutes)
        }

        @Test
        fun `hidden or unknown model is not found`() {
            every { models.findBySlugAndVisibleTrueAndBrandVisibleTrue(any()) } returns null
            val e = assertThrows<ApiException> { public.prices("nope") }
            assertEquals(HttpStatus.NOT_FOUND, e.status)
        }
    }

    @Nested
    inner class Brands {
        @Test
        fun `brand name is unique ignoring case`() {
            every { brands.findByNameIgnoreCase("apple") } returns brand(uid(1), "Apple")
            val e = assertThrows<ApiException> { admin.createBrand(BrandInput("apple")) }
            assertEquals("name", e.fields.keys.single())
        }

        @Test
        fun `brand with models cannot be deleted`() {
            every { brands.findById(uid(1)) } returns Optional.of(brand(uid(1), "Apple"))
            every { models.existsByBrandId(uid(1)) } returns true
            val e = assertThrows<ApiException> { admin.deleteBrand(uid(1)) }
            assertEquals(HttpStatus.CONFLICT, e.status)
            verify(exactly = 0) { brands.delete(any()) }
        }

        @Test
        fun `stale version is rejected`() {
            every { brands.findById(uid(1)) } returns Optional.of(brand(uid(1), "Apple").apply { version = 3 })
            val e = assertThrows<ApiException> { admin.updateBrand(uid(1), BrandInput("Apple", version = 2)) }
            assertEquals(CommonMetadata.Errors.STALE, e.code)
        }
    }

    @Nested
    inner class Models {
        @Test
        fun `model gets slug and aliases`() {
            val apple = brand(uid(1), "Apple")
            every { brands.findById(uid(1)) } returns Optional.of(apple)
            every { models.findByBrandIdAndNameIgnoreCase(uid(1), "iPhone 13 Pro") } returns null
            every { models.existsBySlug(any()) } returns false
            val saved = slot<DeviceModel>()
            every { models.save(capture(saved)) } answers { saved.captured.apply { id = uid(5) } }

            val input = ModelInput(uid(1), " iPhone 13 Pro ", aliases = listOf("13 pro", " 13 PRO ", ""))
            val view = admin.createModel(input)

            assertEquals("apple-iphone-13-pro", view.slug)
            assertEquals(listOf("13 pro"), view.aliases)
        }

        @Test
        fun `duplicate slug gets suffix`() {
            val apple = brand(uid(1), "Apple")
            every { brands.findById(uid(1)) } returns Optional.of(apple)
            every { models.findByBrandIdAndNameIgnoreCase(any(), any()) } returns null
            every { models.existsBySlug("apple-iphone-13") } returns true
            every { models.existsBySlug("apple-iphone-13-2") } returns false
            every { models.save(any()) } answers { firstArg<DeviceModel>().apply { id = uid(6) } }
            assertEquals("apple-iphone-13-2", admin.createModel(ModelInput(uid(1), "iPhone-13")).slug)
        }
    }

    @Nested
    inner class Services {
        @Test
        fun `service used in requests cannot be deleted`() {
            every { services.findById(uid(2)) } returns Optional.of(service(uid(2), "Flex cable"))
            every { prices.existsByServiceId(uid(2)) } returns false
            every { usage.isServiceUsed(uid(2)) } returns true
            val e = assertThrows<ApiException> { admin.deleteService(uid(2)) }
            assertEquals(Metadata.Errors.SERVICE_IN_USE, e.code)
        }

        private fun withSymptom(id: UUID, name: String, symptom: String?) =
            service(id, name).apply { this.symptom = symptom }

        private fun phoneServices(vararg list: RepairService) {
            every { services.findAllByDeviceTypeOrderBySortAscNameAsc(DeviceType.PHONE) } returns list.toList()
        }

        @Test
        fun `a symptom used by another service is an error at the field, case ignored`() {
            phoneServices(withSymptom(uid(1), "Screen", "Broken screen"), withSymptom(uid(2), "Battery", null))
            every { services.findById(uid(2)) } returns Optional.of(withSymptom(uid(2), "Battery", null))
            every { services.findByDeviceTypeAndNameIgnoreCase(DeviceType.PHONE, "Battery") } returns null
            val e = assertThrows<ApiException> {
                admin.updateService(uid(2), ServiceInput("Battery", symptom = " broken SCREEN ", version = 0))
            }
            assertEquals(Metadata.Errors.SERVICE_SYMPTOM_DUPLICATE, e.code)
            assertEquals("symptom", e.fields.keys.single())
        }

        @Test
        fun `a service keeps its own symptom, a blank symptom is stored as none`() {
            val screen = withSymptom(uid(1), "Screen", "Broken screen")
            phoneServices(screen)
            every { services.findById(uid(1)) } returns Optional.of(screen)
            every { services.findByDeviceTypeAndNameIgnoreCase(DeviceType.PHONE, "Screen") } returns screen
            every { services.saveAndFlush(any()) } answers { firstArg() }
            val kept = admin.updateService(uid(1), ServiceInput("Screen", symptom = "Broken screen", version = 0))
            assertEquals("Broken screen", kept.symptom)
            val cleared = admin.updateService(uid(1), ServiceInput("Screen", symptom = "  ", version = 0))
            assertEquals(null, cleared.symptom)
        }

        @Test
        fun `a new service gets its trimmed symptom`() {
            phoneServices(withSymptom(uid(1), "Screen", "Broken screen"))
            every { services.findByDeviceTypeAndNameIgnoreCase(DeviceType.PHONE, "Battery") } returns null
            every { services.save(any()) } answers { firstArg<RepairService>().apply { id = uid(3) } }
            val created = admin.createService(ServiceInput("Battery", symptom = " Drains fast "))
            assertEquals("Drains fast", created.symptom)
        }
    }

    @Nested
    inner class ChoiceGroups {
        private fun inGroup(id: UUID, name: String, group: String?) =
            service(id, name).apply { choiceGroup = group }

        private fun phoneServices(vararg list: RepairService) {
            every { services.findAllByDeviceTypeOrderBySortAscNameAsc(DeviceType.PHONE) } returns list.toList()
        }

        private fun editing(service: RepairService) {
            every { services.findById(service.id!!) } returns Optional.of(service)
            every { services.findByDeviceTypeAndNameIgnoreCase(DeviceType.PHONE, service.name) } returns service
            every { services.saveAndFlush(any()) } answers { firstArg() }
        }

        @Test
        fun `a blank group is stored as none`() {
            val glass = inGroup(uid(2), "Glass", "Screen")
            phoneServices(inGroup(uid(1), "Screen", "Screen"), glass)
            editing(glass)
            val saved = admin.updateService(uid(2), ServiceInput("Glass", choiceGroup = "  ", version = 0))
            assertEquals(null, saved.choiceGroup)
        }

        @Test
        fun `another case of an existing group takes the existing spelling`() {
            val glass = inGroup(uid(2), "Glass", null)
            phoneServices(inGroup(uid(1), "Screen", "Screen"), glass)
            editing(glass)
            val saved = admin.updateService(uid(2), ServiceInput("Glass", choiceGroup = " sCREEN ", version = 0))
            assertEquals("Screen", saved.choiceGroup)
        }

        @Test
        fun `a new service gets its trimmed new group`() {
            phoneServices(inGroup(uid(1), "Screen", "Screen"))
            every { services.findByDeviceTypeAndNameIgnoreCase(DeviceType.PHONE, "Back") } returns null
            every { services.save(any()) } answers { firstArg<RepairService>().apply { id = uid(3) } }
            val created = admin.createService(ServiceInput("Back", choiceGroup = " Back cover "))
            assertEquals("Back cover", created.choiceGroup)
        }
    }

    @Nested
    inner class Tariffs {
        private val apple = brand(uid(1), "Apple")
        private val m = model(uid(1), apple, "iPhone 13")
        private val screen = service(uid(1), "Screen")

        private fun setup(existing: List<ModelPrice>) {
            every { models.findWithAliasesById(uid(1)) } returns m
            every { services.findAllByDeviceTypeOrderBySortAscNameAsc(DeviceType.PHONE) } returns listOf(screen)
            every { prices.findAllByModelId(uid(1)) } returns existing
        }

        @Test
        fun `a price and a half-hour repair time are saved`() {
            val price = ModelPrice(m, screen, 3000).apply { id = uid(1); version = 4 }
            setup(listOf(price))
            admin.saveTariffs(uid(1), TariffUpdate(listOf(TariffRowInput(uid(1), 4990, false, 30, 4))))
            assertEquals(4990, price.priceRub)
            assertEquals(30, price.durationMinutes)
        }

        @Test
        fun `a from price is saved, from without a price is an error at the price`() {
            val price = ModelPrice(m, screen, 3000).apply { id = uid(1); version = 4 }
            setup(listOf(price))
            admin.saveTariffs(uid(1), TariffUpdate(listOf(TariffRowInput(uid(1), 2500, true, null, 4))))
            assertEquals(true, price.fromPrice)
            val e = assertThrows<ApiException> {
                admin.saveTariffs(uid(1), TariffUpdate(listOf(TariffRowInput(uid(1), null, true, null, 4))))
            }
            assertEquals(Metadata.Errors.FROM_WITHOUT_PRICE, e.fields["rows[0].priceRub"])
        }

        @Test
        fun `stale row version is a conflict`() {
            setup(listOf(ModelPrice(m, screen, 3000).apply { id = uid(1); version = 5 }))
            val e = assertThrows<ApiException> {
                admin.saveTariffs(uid(1), TariffUpdate(listOf(TariffRowInput(uid(1), 4990, false, null, 4))))
            }
            assertEquals(CommonMetadata.Errors.STALE, e.code)
        }

        @Test
        fun `new price is created when row had none`() {
            setup(emptyList())
            admin.saveTariffs(uid(1), TariffUpdate(listOf(TariffRowInput(uid(1), 4990, false, 60, null))))
            verify { prices.save(match { it.priceRub == 4990 && it.durationMinutes == 60 }) }
        }
    }

    @Nested
    inner class Favorites {
        @Test
        fun `more than twelve favorites are rejected`() {
            val e = assertThrows<ApiException> { admin.saveFavorites((1..13).map { uid(it) }) }
            assertEquals("modelIds", e.fields.keys.single())
        }

        @Test
        fun `duplicate favorite is rejected`() {
            val e = assertThrows<ApiException> { admin.saveFavorites(listOf(uid(1), uid(1))) }
            assertEquals(Metadata.Errors.FAVORITES_DUPLICATE, e.code)
        }

        @Test
        fun `favorites are saved in given order`() {
            val apple = brand(uid(1), "Apple")
            val a = model(uid(1), apple, "iPhone 13")
            val b = model(uid(2), apple, "iPhone 11")
            every { models.findAllByIdIn(listOf(uid(2), uid(1))) } returns listOf(a, b)
            every { favorites.findAllByOrderByPositionAsc() } returns listOf(FavoriteModel(a, 0))
            admin.saveFavorites(listOf(uid(2), uid(1)))
            verify { favorites.save(match { it.model === b && it.position == 0 }) }
        }
    }
}
