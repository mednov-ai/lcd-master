package ru.lcdmaster

import jakarta.persistence.EntityManagerFactory
import java.net.URLEncoder
import java.time.Instant
import org.hibernate.SessionFactory
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.security.crypto.password.PasswordEncoder
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.identity.entity.Account
import ru.lcdmaster.identity.repo.AccountRepository
import ru.lcdmaster.orders.entity.OrderStatus
import ru.lcdmaster.orders.service.OrderFilter
import ru.lcdmaster.orders.service.OrderListService
import ru.lcdmaster.support.ApiClient
import ru.lcdmaster.support.IntegrationTest
import tools.jackson.databind.JsonNode

class OrderListIntegrationTest : IntegrationTest() {
    @Autowired lateinit var accounts: AccountRepository
    @Autowired lateinit var encoder: PasswordEncoder
    @Autowired lateinit var lists: OrderListService
    @Autowired lateinit var emf: EntityManagerFactory

    private val password = "List-pass-42"

    private fun signedIn(username: String, address: String, vararg roles: StaffRole): ApiClient {
        if (accounts.findByUsernameIgnoreCase(username) == null) {
            val now = Instant.now()
            val account = Account(username, encoder.encode(password)!!, now, now, fullName = "Name of $username")
            account.roles = roles.toMutableSet()
            accounts.save(account)
        }
        val c = client(address)
        val login = c.post("/api/v1/auth/password", mapOf("username" to username, "password" to password))
        assertEquals(200, login.status)
        c.refreshCsrf()
        return c
    }

    @Suppress("LongParameterList")
    private fun create(
        seller: ApiClient,
        phone: String,
        device: String,
        point: String,
        imei: String? = null,
        dueAt: Instant? = null,
    ): JsonNode {
        val form = mutableMapOf<String, Any>("phone" to phone, "pointId" to point, "deviceName" to device)
        form["problem"] = "x"
        if (imei != null) form["imei"] = imei
        if (dueAt != null) form["dueAt"] = dueAt.toString()
        val created = seller.post("/api/v1/admin/orders", form)
        assertEquals(201, created.status, created.body)
        return created.json!!
    }

    private fun encode(value: String): String = URLEncoder.encode(value, Charsets.UTF_8)

    private fun numbers(page: JsonNode): List<String> {
        val found = mutableListOf<String>()
        for (row in page["items"]) found.add(row["number"].asString())
        return found
    }

    private fun statements(block: () -> Unit): Long {
        val stats = emf.unwrap(SessionFactory::class.java).statistics
        stats.clear()
        block()
        return stats.prepareStatementCount
    }

    @Test
    fun `filters by status, master and point and searches by number, phone, imei and device`() {
        val seller = signedIn("list-seller", "10.40.0.1", StaffRole.SELLER)
        val points = seller.get("/api/v1/admin/points").json!!
        val first = points[0]["id"].asString()
        val second = points[1]["id"].asString()
        val a = create(seller, "89167770001", "Galaxy Zlist A", first, imei = "359000000000111")
        val b = create(seller, "89167770002", "Galaxy Zlist B", second)
        val c = create(seller, "89167770003", "Pixel Zlist C", first)
        val master = signedIn("list-master", "10.40.0.2", StaffRole.MASTER)
        master.post("/api/v1/admin/orders/${b["id"].asString()}/take", mapOf<String, Any>())
        seller.post("/api/v1/admin/orders/${c["id"].asString()}/status", mapOf("status" to "DIAGNOSTICS"))

        val byDevice = seller.get("/api/v1/admin/orders?q=zlist").json!!
        assertEquals(setOf(a, b, c).map { it["number"].asString() }.toSet(), numbers(byDevice).toSet())
        assertEquals(numbers(byDevice).first(), c["number"].asString(), "newest first")

        val byImei = seller.get("/api/v1/admin/orders?q=359000000000111").json!!
        assertEquals(listOf(a["number"].asString()), numbers(byImei))
        val byPhone = seller.get("/api/v1/admin/orders?q=" + encode("8 916 777-00-02")).json!!
        assertEquals(listOf(b["number"].asString()), numbers(byPhone))
        val number = a["number"].asString()
        assertEquals(listOf(number), numbers(seller.get("/api/v1/admin/orders?q=" + encode(number)).json!!))

        val diagnostics = seller.get("/api/v1/admin/orders?q=zlist&status=DIAGNOSTICS").json!!
        assertEquals(listOf(c["number"].asString()), numbers(diagnostics))
        val atSecond = seller.get("/api/v1/admin/orders?q=zlist&pointId=$second").json!!
        assertEquals(listOf(b["number"].asString()), numbers(atSecond))
        val taken = seller.get("/api/v1/admin/orders/${b["id"].asString()}").json!!
        val masterId = taken["master"]["id"].asString()
        val byMaster = seller.get("/api/v1/admin/orders?q=zlist&masterId=$masterId").json!!
        assertEquals(listOf(b["number"].asString()), numbers(byMaster))
        assertEquals(2, seller.get("/api/v1/admin/orders?q=zlist&free=true").json!!["items"].size())
        val row = byDevice["items"].first { it["number"] == b["number"] }
        assertEquals("Name of list-master", row["masterName"].asString())
    }

    @Test
    fun `a master sees his orders and free ones, the list loads without n+1`() {
        val seller = signedIn("list-seller2", "10.40.0.3", StaffRole.SELLER)
        val point = seller.get("/api/v1/admin/points").json!![0]["id"].asString()
        val orders = (1..4).map { create(seller, "8916777010$it", "Honor Ylist $it", point) }
        val mine = signedIn("list-master2", "10.40.0.4", StaffRole.MASTER)
        val other = signedIn("list-master3", "10.40.0.5", StaffRole.MASTER)
        mine.post("/api/v1/admin/orders/${orders[0]["id"].asString()}/take", mapOf<String, Any>())
        other.post("/api/v1/admin/orders/${orders[1]["id"].asString()}/take", mapOf<String, Any>())

        val seen = numbers(mine.get("/api/v1/admin/orders?q=ylist").json!!).toSet()
        val expected = listOf(orders[0], orders[2], orders[3]).map { it["number"].asString() }.toSet()
        assertEquals(expected, seen)
        assertEquals(4, seller.get("/api/v1/admin/orders?q=ylist").json!!["items"].size())

        val count = statements {
            val page = lists.list(OrderFilter(query = "list"), false, 0, 20, "list-seller2")
            assertTrue(page.items.size >= 4)
        }
        assertTrue(count <= 4, "statements: $count")
    }

    @Test
    fun `overdue keeps orders in repair past their due time, counts follow the search and the role`() {
        val seller = signedIn("list-seller4", "10.40.0.6", StaffRole.SELLER)
        val point = seller.get("/api/v1/admin/points").json!![0]["id"].asString()
        val yesterday = Instant.now().minusSeconds(DAY)
        val late = create(seller, "89167770201", "Vivo Wlist late", point, dueAt = yesterday)
        val ready = create(seller, "89167770202", "Vivo Wlist ready", point, dueAt = yesterday)
        create(seller, "89167770203", "Vivo Wlist later", point, dueAt = Instant.now().plusSeconds(DAY))
        val taken = create(seller, "89167770204", "Vivo Wlist taken", point)
        seller.post("/api/v1/admin/orders/${ready["id"].asString()}/status", mapOf("status" to "READY"))
        val master = signedIn("list-master4", "10.40.0.7", StaffRole.MASTER)
        master.post("/api/v1/admin/orders/${taken["id"].asString()}/take", mapOf<String, Any>())

        val overdue = seller.get("/api/v1/admin/orders?q=wlist&overdue=true").json!!
        assertEquals(listOf(late["number"].asString()), numbers(overdue))

        val counts = seller.get("/api/v1/admin/orders/counts?q=wlist").json!!
        assertEquals(4, counts["all"].asInt())
        assertEquals(0, counts["mine"].asInt(), "a seller has no orders of his own")
        assertEquals(3, counts["free"].asInt())
        assertEquals(1, counts["overdue"].asInt())
        assertEquals(3, counts["byStatus"]["ACCEPTED"].asInt())
        assertEquals(1, counts["byStatus"]["READY"].asInt())
        assertEquals(0, counts["byStatus"]["ISSUED"].asInt())

        val own = master.get("/api/v1/admin/orders/counts?q=wlist").json!!
        assertEquals(4, own["all"].asInt(), "free orders and his own")
        assertEquals(1, own["mine"].asInt())
    }

    private companion object {
        const val DAY = 86_400L
    }
}
