package ru.lcdmaster

import java.time.Duration
import java.time.Instant
import java.time.ZoneId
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
import ru.lcdmaster.dto.ContactChannel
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
    fun `the contact channel chosen on the site is stored, an unknown one is rejected`() {
        val c = client("10.3.0.7")
        val sent = mapOf("phone" to "89167770011", "consent" to true, "contactChannel" to "WHATSAPP")
        assertEquals(201, c.post("/api/v1/requests", sent, withCsrf = false).status)
        val saved = requests.findAll().single { it.phone == "+79167770011" }
        assertEquals(ContactChannel.WHATSAPP, saved.contactChannel)

        val before = requests.count()
        val fax = mapOf("phone" to "89167770022", "consent" to true, "contactChannel" to "FAX")
        assertEquals(400, c.post("/api/v1/requests", fax, withCsrf = false).status)
        assertEquals(before, requests.count())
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
    fun `a request goes from the call to the order, every step lands in the history`() {
        assertEquals(401, client("10.3.0.5").get("/api/v1/admin/requests").status)
        val sent = mapOf("phone" to "89165554433", "consent" to true)
        client("10.3.0.6").post("/api/v1/requests", sent, withCsrf = false)
        val s = staff()
        val news = s.get("/api/v1/admin/requests?status=NEW").json!!["items"]
        val item = news.first { it["phone"].asString() == "+79165554433" }
        val id = item["id"].asString()
        val base = "/api/v1/admin/requests/$id"

        val taken = s.post("$base/take", mapOf("version" to item["version"].asLong()))
        assertEquals(200, taken.status, taken.body)
        assertEquals("IN_PROGRESS", taken.json!!["status"].asString())
        assertTrue(s.get("/api/v1/admin/requests?status=NEW").json!!["items"].none { it["id"].asString() == id })
        val stale = s.post("$base/take", mapOf("version" to item["version"].asLong()))
        assertEquals(409, stale.status)

        val point = s.get("/api/v1/admin/points").json!![0]
        val yesterday = Instant.now().minus(Duration.ofDays(1)).toString()
        val version = taken.json!!["version"].asLong()
        val pointId = point["id"].asString()
        val past = s.post("$base/visit", mapOf("version" to version, "visitAt" to yesterday, "pointId" to pointId))
        assertEquals(400, past.status)
        assertTrue(past.json!!["fields"].has("visitAt"), past.body)
        val visitAt = Instant.now().plus(Duration.ofMinutes(5))
        val before = s.get("/api/v1/admin/requests").json!!["visitsToday"].asLong()
        val visit = mapOf("version" to version, "visitAt" to visitAt.toString(), "pointId" to pointId)
        val waiting = s.post("$base/visit", visit)
        assertEquals(200, waiting.status, waiting.body)
        assertEquals("WAITING", waiting.json!!["status"].asString())
        assertEquals(point["name"].asString(), waiting.json!!["visitPointName"].asString())
        val zone = ZoneId.of("Europe/Moscow")
        val today = visitAt.atZone(zone).toLocalDate() == Instant.now().atZone(zone).toLocalDate()
        val list = s.get("/api/v1/admin/requests?status=WAITING").json!!
        assertEquals(before + if (today) 1 else 0, list["visitsToday"].asLong())
        assertTrue(list["items"].any { it["id"].asString() == id })

        val other = s.post("$base/cancel", mapOf("version" to waiting.json!!["version"].asLong(), "reason" to "OTHER"))
        assertEquals(400, other.status)
        assertTrue(other.json!!["fields"].has("comment"), other.body)
        assertEquals(201, s.post("$base/notes", mapOf("text" to "called twice, no answer")).status)

        val form = mapOf(
            "phone" to "+79165554433", "pointId" to point["id"].asString(), "deviceName" to "Nokia 3310",
            "serviceIds" to emptyList<String>(), "problem" to "no sound", "requestId" to id,
        )
        val order = s.post("/api/v1/admin/orders", form)
        assertEquals(201, order.status, order.body)
        val number = order.json!!["number"].asString()
        val done = s.get("/api/v1/admin/requests?status=DONE").json!!["items"].single { it["id"].asString() == id }
        assertEquals(number, done["orderNumber"].asString())

        val events = s.get("$base/events").json!!
        val history = mutableListOf<String>()
        for (index in 0 until events.size()) history.add(events[index]["text"].asString())
        assertEquals(4, history.size, history.toString())
        assertTrue(history[0].contains(number), history.toString())
        assertEquals("called twice, no answer", history[1])
        assertTrue(history[2].contains(point["name"].asString()), history.toString())
    }

    @Test
    fun `a refused request has a reason, can be reopened, and gives no order`() {
        val form = mapOf("phone" to "89165554400", "consent" to true)
        client("10.3.0.7").post("/api/v1/requests", form, withCsrf = false)
        val s = staff()
        val news = s.get("/api/v1/admin/requests?status=NEW").json!!["items"]
        val item = news.first { it["phone"].asString() == "+79165554400" }
        val base = "/api/v1/admin/requests/${item["id"].asString()}"
        val reason = mapOf(
            "version" to item["version"].asLong(), "reason" to "TOO_EXPENSIVE", "comment" to "found cheaper",
        )
        val refused = s.post("$base/cancel", reason)
        assertEquals(200, refused.status, refused.body)
        assertEquals("TOO_EXPENSIVE", refused.json!!["cancelReason"].asString())

        val point = s.get("/api/v1/admin/points").json!![0]["id"].asString()
        val orderForm = mapOf(
            "phone" to "+79165554400", "pointId" to point, "deviceName" to "Nokia 3310",
            "serviceIds" to emptyList<String>(), "problem" to "no sound", "requestId" to item["id"].asString(),
        )
        val order = s.post("/api/v1/admin/orders", orderForm)
        assertEquals(400, order.status, order.body)
        assertTrue(order.json!!["fields"].has("requestId"), order.body)

        val reopened = s.post("$base/reopen", mapOf("version" to refused.json!!["version"].asLong()))
        assertEquals(200, reopened.status, reopened.body)
        assertEquals("IN_PROGRESS", reopened.json!!["status"].asString())
        assertTrue(reopened.json!!["cancelReason"].isNull)
    }
}
