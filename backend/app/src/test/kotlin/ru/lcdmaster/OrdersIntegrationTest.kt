package ru.lcdmaster

import java.time.Instant
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.security.crypto.password.PasswordEncoder
import ru.lcdmaster.catalog.repo.DeviceModelRepository
import ru.lcdmaster.catalog.service.CatalogAdminService
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.identity.entity.Account
import ru.lcdmaster.identity.repo.AccountRepository
import ru.lcdmaster.support.ApiClient
import ru.lcdmaster.support.IntegrationTest

class OrdersIntegrationTest : IntegrationTest() {
    @Autowired lateinit var accounts: AccountRepository
    @Autowired lateinit var encoder: PasswordEncoder
    @Autowired lateinit var models: DeviceModelRepository
    @Autowired lateinit var catalog: CatalogAdminService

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
}
