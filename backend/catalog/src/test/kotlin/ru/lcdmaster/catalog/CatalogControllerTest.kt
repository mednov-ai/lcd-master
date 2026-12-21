package ru.lcdmaster.catalog

import com.ninjasquad.springmockk.MockkBean
import io.mockk.every
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.context.annotation.Import
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import ru.lcdmaster.catalog.service.CatalogAdminService
import ru.lcdmaster.catalog.service.PublicCatalogService
import ru.lcdmaster.catalog.dto.CatalogView
import ru.lcdmaster.catalog.dto.ModelPricesView
import ru.lcdmaster.catalog.controller.PublicCatalogController
import ru.lcdmaster.catalog.dto.PublicPrice
import ru.lcdmaster.common.entity.DeviceType
import ru.lcdmaster.common.error.notFound
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.catalog.Metadata

@SpringBootApplication(scanBasePackages = ["ru.lcdmaster"])
class CatalogTestApp

@Import(Messages::class)
@WebMvcTest(PublicCatalogController::class)
@AutoConfigureMockMvc(addFilters = false)
class CatalogControllerTest(@Autowired val mvc: MockMvc) {
    @MockkBean lateinit var catalog: PublicCatalogService
    @MockkBean lateinit var admin: CatalogAdminService

    @Test
    fun `prices return null for price on request`() {
        every { catalog.prices("apple-iphone-13") } returns ModelPricesView(
            "apple-iphone-13", "iPhone 13", "Apple", DeviceType.PHONE,
            listOf(PublicPrice(uid(1), "Screen", null, false, 30, "Broken screen", "Screen")),
        )
        mvc.get("/api/v1/models/apple-iphone-13/prices").andExpect {
            status { isOk() }
            jsonPath("$.services[0].priceRub") { value(null as Any?) }
            jsonPath("$.deviceType") { value("PHONE") }
            jsonPath("$.services[0].name") { value("Screen") }
            jsonPath("$.services[0].durationMinutes") { value(30) }
            jsonPath("$.services[0].symptom") { value("Broken screen") }
            jsonPath("$.services[0].choiceGroup") { value("Screen") }
        }
    }

    @Test
    fun `catalog lists favorites`() {
        every { catalog.catalog() } returns CatalogView(emptyList(), emptyList(), listOf("apple-iphone-13"), emptyMap())
        mvc.get("/api/v1/catalog").andExpect {
            status { isOk() }
            jsonPath("$.favorites[0]") { value("apple-iphone-13") }
        }
    }

    @Test
    fun `unknown model is 404`() {
        every { catalog.prices("x") } answers { notFound(Metadata.Errors.MODEL_NOT_FOUND) }
        mvc.get("/api/v1/models/x/prices").andExpect { status { isNotFound() } }
    }
}
