package ru.lcdmaster

import java.time.Instant
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.security.crypto.password.PasswordEncoder
import ru.lcdmaster.catalog.repo.DeviceModelRepository
import ru.lcdmaster.catalog.service.CatalogAdminService
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.identity.entity.Account
import ru.lcdmaster.identity.repo.AccountRepository
import ru.lcdmaster.orders.Metadata
import ru.lcdmaster.orders.entity.OrderStatus
import ru.lcdmaster.orders.repo.RepairOrderRepository
import ru.lcdmaster.support.ApiClient
import ru.lcdmaster.support.IntegrationTest

class OrdersIntegrationTest : IntegrationTest() {
    @Autowired lateinit var accounts: AccountRepository
    @Autowired lateinit var encoder: PasswordEncoder
    @Autowired lateinit var models: DeviceModelRepository
    @Autowired lateinit var catalog: CatalogAdminService
    @Autowired lateinit var messages: Messages
    @Autowired lateinit var orders: RepairOrderRepository

    private val password = "Orders-pass-42"

    /** Number for people: letter Ze, word in capital Cyrillic letters, two digits. */
    private val numberFormat = Regex("""\u0417-[\u0410-\u042F]{4,8}-\d{2}""")

    private fun signedIn(username: String, address: String, vararg roles: StaffRole): ApiClient {
        if (accounts.findByUsernameIgnoreCase(username) == null) {
            val now = Instant.now()
            val account = Account(username, encoder.encode(password)!!, now, now, fullName = "Name of $username")
            account.roles = roles.toMutableSet()
            accounts.save(account)
        }
        val c = client(address)
        val login = c.post("/api/v1/auth/password", mapOf("username" to username, "password" to password))
        assertEquals(200, login.status, login.body)
        c.refreshCsrf()
        return c
    }

    private fun firstPoint(c: ApiClient): String = c.get("/api/v1/admin/points").json!![0]["id"].asString()

    @Test
    fun `seller accepts a catalog model with frozen prices`() {
        val seller = signedIn("order-seller1", "10.30.0.1", StaffRole.SELLER)
        val model = models.findBySlugAndVisibleTrueAndBrandVisibleTrue("apple-iphone-13")!!
        val screen = catalog.tariffs(model.id!!).rows[1]
        val form = mapOf(
            "phone" to "+7 916 555-00-01", "name" to "Petr", "pointId" to firstPoint(seller),
            "modelId" to model.id.toString(), "serviceIds" to listOf(screen.serviceId.toString()),
            "problem" to "Cracked screen", "imei" to "356938035643809",
        )
        val created = seller.post("/api/v1/admin/orders", form)
        assertEquals(201, created.status, created.body)
        val order = created.json!!
        assertTrue(numberFormat.matches(order["number"].asString()), order["number"].asString())
        assertEquals(22, order["trackingCode"].asString().length)
        assertEquals("ACCEPTED", order["status"].asString())
        assertEquals("Apple iPhone 13", order["deviceName"].asString())
        assertEquals(screen.priceRub ?: 0, order["totalRub"].asInt())
        assertEquals("Name of order-seller1", order["createdByName"].asString())
        assertEquals("CREATED", order["history"][0]["type"].asString())

        val again = seller.get("/api/v1/admin/orders/${order["id"].asString()}")
        assertEquals(order["number"].asString(), again.json!!["number"].asString())
    }

    @Test
    fun `device typed by hand and a returning customer`() {
        val seller = signedIn("order-seller2", "10.30.0.2", StaffRole.SELLER)
        val point = firstPoint(seller)
        val first = mapOf("phone" to "89165550002", "name" to "Anna", "pointId" to point,
            "deviceName" to "Honor X9b", "problem" to "Does not charge")
        val one = seller.post("/api/v1/admin/orders", first)
        assertEquals(201, one.status, one.body)
        assertEquals(0, one.json!!["items"].size())

        val lookup = seller.post("/api/v1/admin/customers/lookup", mapOf("phone" to "+7 (916) 555-00-02"))
        assertEquals(200, lookup.status, lookup.body)
        assertEquals("Anna", lookup.json!!["customer"]["name"].asString())
        assertEquals(one.json!!["number"].asString(), lookup.json!!["orders"][0]["number"].asString())

        val two = seller.post("/api/v1/admin/orders", first + ("deviceName" to "Honor X9b again"))
        assertNotEquals(one.json!!["number"].asString(), two.json!!["number"].asString())
        assertEquals(one.json!!["customer"]["id"].asString(), two.json!!["customer"]["id"].asString())
    }

    @Test
    fun `missing device is a field error, a master cannot accept orders`() {
        val seller = signedIn("order-seller3", "10.30.0.3", StaffRole.SELLER)
        val bad = seller.post(
            "/api/v1/admin/orders",
            mapOf("phone" to "89165550003", "pointId" to firstPoint(seller), "problem" to "x"),
        )
        assertEquals(400, bad.status)
        assertTrue(bad.json!!["fields"].has("deviceName"))

        val master = signedIn("order-master3", "10.30.0.4", StaffRole.MASTER)
        val denied = master.post("/api/v1/admin/customers/lookup", mapOf("phone" to "89165550003"))
        assertEquals(403, denied.status)
    }

    @Test
    fun `status changes go to the history, a master cannot issue, names are readable`() {
        val seller = signedIn("order-seller4", "10.30.0.5", StaffRole.SELLER)
        val form = mapOf("phone" to "89165550004", "pointId" to firstPoint(seller), "deviceName" to "Nokia 3310",
            "problem" to "Buttons")
        val id = seller.post("/api/v1/admin/orders", form).json!!["id"].asString()

        val wrong = seller.post("/api/v1/admin/orders/$id/status", mapOf("status" to "ISSUED"))
        assertEquals(409, wrong.status, wrong.body)
        assertTrue(wrong.json!!["message"].asString().contains(ACCEPTED_NAME), wrong.body)

        val ready = seller.post("/api/v1/admin/orders/$id/status", mapOf("status" to "READY", "comment" to "Done"))
        assertEquals(200, ready.status, ready.body)
        val history = ready.json!!["history"]
        assertEquals(2, history.size())
        assertEquals("READY", history[1]["statusTo"].asString())
        assertEquals("Done", history[1]["comment"].asString())

        val master = signedIn("order-master4", "10.30.0.6", StaffRole.MASTER)
        val issue = master.post("/api/v1/admin/orders/$id/status", mapOf("status" to "ISSUED"))
        assertEquals(403, issue.status, issue.body)
        val back = master.post("/api/v1/admin/orders/$id/status", mapOf("status" to "IN_REPAIR"))
        assertEquals(200, back.status, back.body)
        assertEquals("Name of order-master4", back.json!!["history"][2]["staffName"].asString())

        val old = seller.post("/api/v1/admin/orders/$id/status", mapOf("status" to "READY", "version" to 0))
        assertEquals(409, old.status, old.body)
    }

    @Test
    fun `a master sees free orders and his own, another master gets a refusal`() {
        val seller = signedIn("order-seller5", "10.30.0.7", StaffRole.SELLER)
        val form = mapOf("phone" to "89165550005", "pointId" to firstPoint(seller), "deviceName" to "Xiaomi 12",
            "problem" to "Camera")
        val id = seller.post("/api/v1/admin/orders", form).json!!["id"].asString()
        val first = signedIn("order-master5", "10.30.0.8", StaffRole.MASTER)
        val second = signedIn("order-master6", "10.30.0.9", StaffRole.MASTER)
        assertEquals(200, second.get("/api/v1/admin/orders/$id").status)

        val taken = first.post("/api/v1/admin/orders/$id/take", mapOf<String, Any>())
        assertEquals(200, taken.status, taken.body)
        assertEquals("Name of order-master5", taken.json!!["master"]["name"].asString())
        assertEquals(403, second.get("/api/v1/admin/orders/$id").status)
        assertEquals(403, second.post("/api/v1/admin/orders/$id/take", mapOf<String, Any>()).status)

        val masters = seller.get("/api/v1/admin/masters").json!!
        val secondId = masters.first { it["name"].asString() == "Name of order-master6" }["id"].asString()
        val moved = seller.put("/api/v1/admin/orders/$id/master", mapOf("masterId" to secondId))
        assertEquals(200, moved.status, moved.body)
        assertEquals(200, second.get("/api/v1/admin/orders/$id").status)
        assertEquals(403, first.get("/api/v1/admin/orders/$id").status)
    }

    @Test
    fun `an order from a site request keeps its prices and closes the request`() {
        val model = models.findBySlugAndVisibleTrueAndBrandVisibleTrue("apple-iphone-13")!!
        val screen = catalog.tariffs(model.id!!).rows[1]
        val site = client("10.30.0.20")
        val request = mapOf("phone" to "89165550020", "name" to "Vera", "modelSlug" to "apple-iphone-13",
            "serviceIds" to listOf(screen.serviceId.toString()), "consent" to true)
        val sent = site.post("/api/v1/requests", request, withCsrf = false)
        assertEquals(201, sent.status, sent.body)
        val requestId = sent.json!!["id"].asString()

        val seller = signedIn("order-seller7", "10.30.0.21", StaffRole.SELLER)
        val listed = seller.get("/api/v1/admin/requests").json!!["items"].first { it["id"].asString() == requestId }
        assertEquals(model.id.toString(), listed["modelId"].asString())
        assertEquals("SITE", listed["source"].asString())
        val form = mapOf("phone" to listed["phone"].asString(), "name" to "Vera", "pointId" to firstPoint(seller),
            "modelId" to model.id.toString(), "serviceIds" to listOf(listed["items"][0]["serviceId"].asString()),
            "problem" to "Screen", "requestId" to requestId)
        val created = seller.post("/api/v1/admin/orders", form)
        assertEquals(201, created.status, created.body)
        assertEquals(requestId, created.json!!["requestId"].asString())
        assertEquals(listed["items"][0]["priceRub"].asInt(), created.json!!["items"][0]["priceRub"].asInt())

        val after = seller.get("/api/v1/admin/requests").json!!["items"].first { it["id"].asString() == requestId }
        assertEquals("DONE", after["status"].asString())
        assertEquals(created.json!!["id"].asString(), after["orderId"].asString())
        val again = seller.post("/api/v1/admin/orders", form)
        assertEquals(409, again.status, again.body)
    }

    @Test
    fun `only an administrator issues a new tracking code, the old one stops working`() {
        val seller = signedIn("order-seller8", "10.30.0.30", StaffRole.SELLER)
        val form = mapOf("phone" to "89165550030", "pointId" to firstPoint(seller), "deviceName" to "Moto G",
            "problem" to "Speaker")
        val order = seller.post("/api/v1/admin/orders", form).json!!
        val id = order["id"].asString()
        val old = order["trackingCode"].asString()
        assertEquals(403, seller.post("/api/v1/admin/orders/$id/tracking-code").status)
        val admin = signedIn("order-admin8", "10.30.0.31", StaffRole.ADMIN)
        val renewed = admin.post("/api/v1/admin/orders/$id/tracking-code")
        assertEquals(200, renewed.status, renewed.body)
        assertNotEquals(old, renewed.json!!["trackingCode"].asString())
        assertEquals(null, orders.findByTrackingCode(old))
        assertEquals(id, orders.findByTrackingCode(renewed.json!!["trackingCode"].asString())!!.id.toString())
    }

    @Test
    fun `the tracking page shows the order without personal data and is not cached`() {
        val seller = signedIn("order-seller9", "10.30.0.40", StaffRole.SELLER)
        val form = mapOf("phone" to "89165550040", "name" to "Trackname", "imei" to "357111111111040",
            "pointId" to firstPoint(seller), "deviceName" to "Vivo Y36", "problem" to "Glass")
        val order = seller.post("/api/v1/admin/orders", form).json!!
        val code = order["trackingCode"].asString()
        val ready = mapOf("status" to "READY", "comment" to "Internal")
        seller.post("/api/v1/admin/orders/${order["id"].asString()}/status", ready)

        val visitor = client("10.30.0.41")
        val page = visitor.get("/api/v1/track/$code")
        assertEquals(200, page.status, page.body)
        assertEquals(order["number"].asString(), page.json!!["number"].asString())
        assertEquals("READY", page.json!!["status"].asString())
        for (secret in listOf("9165550040", "Trackname", "357111111111040", "Name of order-seller9", "Internal")) {
            assertFalse(page.body.contains(secret), secret)
        }
        assertTrue(page.header("Cache-Control")!!.contains("no-store"))
        assertTrue(page.header("X-Robots-Tag")!!.contains("noindex"))

        val byNumber = java.net.URLEncoder.encode(order["number"].asString(), Charsets.UTF_8)
        val number = visitor.get("/api/v1/track/$byNumber")
        val unknown = visitor.get("/api/v1/track/AAAAAAAAAAAAAAAAAAAAAA")
        assertEquals(404, number.status)
        assertEquals(unknown.status, number.status)
        assertEquals(unknown.body, number.body)
    }

    @Test
    fun `every status has a name in messages`() {
        for (status in OrderStatus.entries) {
            assertTrue(messages.has(Metadata.Status.NAME_PREFIX + status.name), status.name)
        }
    }

    private companion object {
        /** Status name "Accepted" in Russian, written with escapes: no Cyrillic in code. */
        const val ACCEPTED_NAME = "\u041f\u0440\u0438\u043d\u044f\u0442"
    }
}
