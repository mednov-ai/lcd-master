package ru.lcdmaster.catalog

import com.ninjasquad.springmockk.MockkBean
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest
import org.springframework.context.annotation.Import
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import ru.lcdmaster.catalog.controller.CatalogAdminController
import ru.lcdmaster.catalog.service.BrandPriceService
import ru.lcdmaster.catalog.service.CatalogAdminService
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.common.Metadata as CommonMetadata

@Import(Messages::class)
@WebMvcTest(CatalogAdminController::class)
@AutoConfigureMockMvc(addFilters = false)
class BrandPriceControllerTest(@Autowired val mvc: MockMvc) {
    @MockkBean lateinit var admin: CatalogAdminService
    @MockkBean lateinit var grid: BrandPriceService

    @Test
    fun `a negative price is an error at its cell`() {
        mvc.put("/api/v1/admin/brands/${uid(1)}/prices") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"cells":[{"modelId":"${uid(1)}","serviceId":"${uid(2)}","priceRub":-5,"version":1}]}"""
        }.andExpect {
            status { isBadRequest() }
            jsonPath("$.fields['cells[0].priceRub']") { value(CommonMetadata.Validation.PRICE_MIN) }
        }
    }

    @Test
    fun `cells are required`() {
        mvc.put("/api/v1/admin/brands/${uid(1)}/prices") {
            contentType = MediaType.APPLICATION_JSON
            content = "{}"
        }.andExpect {
            status { isBadRequest() }
            jsonPath("$.fields.cells") { exists() }
        }
    }

    @Test
    fun `a symptom longer than a button caption is an error at the field`() {
        mvc.post("/api/v1/admin/services") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"name":"Screen","symptom":"${"x".repeat(Metadata.Limits.SERVICE_SYMPTOM_MAX + 1)}"}"""
        }.andExpect {
            status { isBadRequest() }
            jsonPath("$.fields.symptom") { value(CommonMetadata.Validation.TOO_LONG) }
        }
    }
}
