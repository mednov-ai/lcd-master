package ru.lcdmaster

import java.util.UUID
import java.nio.file.Files
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.system.CapturedOutput
import org.springframework.boot.test.system.OutputCaptureExtension
import ru.lcdmaster.catalog.repo.DeviceModelRepository
import ru.lcdmaster.catalog.service.CatalogAdminService
import ru.lcdmaster.catalog.dto.TariffRowInput
import ru.lcdmaster.catalog.dto.TariffUpdate
import ru.lcdmaster.identity.service.AdminBootstrapper
import ru.lcdmaster.requests.repo.RepairRequestRepository
import ru.lcdmaster.support.ApiClient
import ru.lcdmaster.support.IntegrationTest

@ExtendWith(OutputCaptureExtension::class)
class RequestsIntegrationTest : IntegrationTest() {
    @Autowired lateinit var admin: CatalogAdminService
    @Autowired lateinit var models: DeviceModelRepository
    @Autowired lateinit var requests: RepairRequestRepository
    @Autowired lateinit var bootstrapper: AdminBootstrapper

    private fun staff(): ApiClient {
        val file = Files.createTempFile("pw", ".txt")
        Files.writeString(file, "Staff-password-1")
        bootstrapper.bootstrap("staff", file)
        return client("10.9.0.1").also {
            it.post("/api/v1/auth/password", mapOf("username" to "staff", "password" to "Staff-password-1"))
        }
    }

    /** Seeded phone services sorted by position: 0 diagnostics, 1 screen, 3 battery. */
    private fun serviceId(slug: String, row: Int): UUID {
        val id = models.findBySlugAndVisibleTrueAndBrandVisibleTrue(slug)!!.id!!
        return admin.tariffs(id).rows[row].serviceId
    }

    @Test
    fun `request keeps prices from the moment it was sent`(output: CapturedOutput) {
        val screen = serviceId("apple-iphone-13", 1)
        val c = client("10.3.0.1")
        val sent = c.post(
            "/api/v1/requests",
            mapOf(
                "name" to "Petr", "phone" to "+7 (916) 123-45-67", "modelSlug" to "apple-iphone-13",
                "serviceIds" to listOf(screen), "consent" to true,
            ),
            withCsrf = false,
        )
        assertEquals(201, sent.status)
        assertTrue(sent.json!!["message"].asString().contains("10%"))

        val modelId = models.findBySlugAndVisibleTrueAndBrandVisibleTrue("apple-iphone-13")!!.id!!
        val before = admin.tariffs(modelId).rows.first { it.serviceId == screen }
        val raised = TariffRowInput(screen, (before.priceRub ?: 0) + 1000, false, null, before.version)
        admin.saveTariffs(modelId, TariffUpdate(listOf(raised)))

        val list = staff().get("/api/v1/admin/requests").json!!
        val mine = list["items"].first { it["phone"].asString() == "+79161234567" }
        assertEquals("Apple iPhone 13", mine["modelName"].asString())
        assertEquals(before.priceRub, mine["items"][0]["priceRub"].asInt())
        assertFalse(output.all.contains("123-45-67"))
        assertFalse(output.all.contains("9161234567"))
    }

    @Test
    fun `invalid phone and missing consent are rejected`() {
        val c = client("10.3.0.2")
        val badPhone = c.post("/api/v1/requests", mapOf("phone" to "12345", "consent" to true), withCsrf = false)
        assertEquals(400, badPhone.status)
        assertEquals("phone", badPhone.json!!["fields"].propertyNames().first())
        val noConsent = c.post("/api/v1/requests", mapOf("phone" to "89161234567", "consent" to false), withCsrf = false)
        assertEquals(400, noConsent.status)
        assertTrue(noConsent.json!!["fields"].has("consent"))
    }

    @Test
    fun `sixth request in ten minutes from one address is rejected with phone`() {
        val c = client("10.3.0.3")
        repeat(5) {
            assertEquals(201, c.post("/api/v1/requests", mapOf("phone" to "89160000000", "consent" to true), withCsrf = false).status)
        }
        val sixth = c.post("/api/v1/requests", mapOf("phone" to "89160000000", "consent" to true), withCsrf = false)
        assertEquals(429, sixth.status)
        assertTrue(sixth.json!!["message"].asString().contains("+7 (963) 656-43-12"))
    }

    @Test
    fun `honeypot request is answered but not saved`() {
        val before = requests.count()
        val r = client("10.3.0.4").post(
            "/api/v1/requests", mapOf("phone" to "89161112233", "consent" to true, "website" to "spam.example"), withCsrf = false,
        )
        assertEquals(201, r.status)
        assertEquals(before, requests.count())
    }

    @Test
    fun `admin changes status and anonymous cannot read requests`() {
        assertEquals(401, client("10.3.0.5").get("/api/v1/admin/requests").status)
        client("10.3.0.6").post("/api/v1/requests", mapOf("phone" to "89165554433", "consent" to true), withCsrf = false)
        val s = staff()
        val item = s.get("/api/v1/admin/requests?status=NEW").json!!["items"].first { it["phone"].asString() == "+79165554433" }
        val change = mapOf("status" to "IN_PROGRESS", "version" to item["version"].asLong())
        val changed = s.patch("/api/v1/admin/requests/${item["id"].asString()}", change)
        assertEquals(200, changed.status)
        assertEquals("IN_PROGRESS", changed.json!!["status"].asString())
        val news = s.get("/api/v1/admin/requests?status=NEW").json!!["items"]
        assertTrue(news.none { it["id"].asString() == item["id"].asString() })
    }
}
