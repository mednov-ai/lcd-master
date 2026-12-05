package ru.lcdmaster

import java.util.UUID
import java.time.Instant
import java.util.concurrent.Callable
import java.util.concurrent.CyclicBarrier
import java.util.concurrent.Executors
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.security.crypto.password.PasswordEncoder
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.common.error.ApiException
import ru.lcdmaster.identity.dto.StaffUpdate
import ru.lcdmaster.identity.entity.Account
import ru.lcdmaster.identity.repo.AccountRepository
import ru.lcdmaster.identity.repo.AuthAttemptRepository
import ru.lcdmaster.identity.service.StaffService
import ru.lcdmaster.support.ApiClient
import ru.lcdmaster.support.IntegrationTest

class StaffIntegrationTest : IntegrationTest() {
    @Autowired lateinit var accounts: AccountRepository
    @Autowired lateinit var attempts: AuthAttemptRepository
    @Autowired lateinit var encoder: PasswordEncoder
    @Autowired lateinit var staff: StaffService

    private val password = "Correct-horse-42"
    private var address = 0

    private val paused = mutableListOf<UUID>()

    /** Every test builds its own set of administrators; accounts of other test classes are paused meanwhile. */
    @BeforeEach
    fun pauseOthers() {
        attempts.deleteAll()
        for (account in accounts.findAll()) {
            if (!account.enabled) continue
            account.enabled = false
            accounts.save(account)
            paused.add(account.id!!)
        }
    }

    @AfterEach
    fun resumeOthers() {
        for (account in accounts.findAll()) {
            if (account.id in paused) {
                account.enabled = true
            } else {
                account.enabled = false
            }
            accounts.save(account)
        }
        paused.clear()
    }

    private fun employee(username: String, vararg roles: StaffRole): Account {
        val now = Instant.now()
        val account = Account(username, encoder.encode(password)!!, now, now)
        account.roles = roles.toMutableSet()
        return accounts.save(account)
    }

    private fun signedIn(username: String, secret: String = password): ApiClient {
        address += 1
        val c = client("10.7.0.$address")
        val login = c.post("/api/v1/auth/password", mapOf("username" to username, "password" to secret))
        assertEquals(200, login.status, login.body)
        c.refreshCsrf()
        return c
    }

    @Test
    fun `new employee with temporary password may only change it, then gets own roles`() {
        employee("adm1", StaffRole.ADMIN)
        val admin = signedIn("adm1")
        val created = admin.post(
            "/api/v1/admin/staff",
            mapOf(
                "username" to "sel1",
                "name" to "Seller One",
                "roles" to listOf("SELLER"),
                "temporaryPassword" to "Temp-pass-11",
            ),
        )
        assertEquals(201, created.status, created.body)
        assertTrue(created.json!!["mustChangePassword"].asBoolean())

        val seller = signedIn("sel1", "Temp-pass-11")
        assertTrue(seller.get("/api/v1/auth/me").json!!["mustChangePassword"].asBoolean())
        val blocked = seller.get("/api/v1/admin/requests")
        assertEquals(403, blocked.status)
        assertEquals("error.password-change-required", blocked.json!!["code"].asString())

        val change = seller.post(
            "/api/v1/admin/security/password",
            mapOf("current" to "Temp-pass-11", "next" to "Own-pass-2222"),
        )
        assertEquals(200, change.status, change.body)
        assertEquals(listOf("SELLER"), change.json!!["roles"].values().map { it.asString() })
        seller.refreshCsrf()
        assertEquals(200, seller.get("/api/v1/admin/requests").status)
    }

    @Test
    fun `roles limit what an employee can do`() {
        employee("sel2", StaffRole.SELLER)
        employee("mas2", StaffRole.MASTER)
        val seller = signedIn("sel2")
        val master = signedIn("mas2")

        assertEquals(200, seller.get("/api/v1/admin/brands").status)
        assertEquals(200, master.get("/api/v1/admin/brands").status)
        val brand = seller.get("/api/v1/admin/brands").json!![0]["id"].asString()
        val sheet = seller.get("/api/v1/admin/models?brandId=$brand").json!![0]["id"].asString()
        val save = seller.put("/api/v1/admin/models/$sheet/tariffs", mapOf("rows" to emptyList<Any>()))
        assertEquals(403, save.status)
        assertEquals("error.access-denied", save.json!!["code"].asString())

        assertEquals(403, master.get("/api/v1/admin/requests").status)
        assertEquals(403, master.get("/api/v1/admin/staff").status)
        assertEquals(403, seller.get("/api/v1/admin/staff").status)
    }

    @Test
    fun `combined roles add up`() {
        employee("both", StaffRole.MASTER, StaffRole.SELLER)
        val both = signedIn("both")
        assertEquals(200, both.get("/api/v1/admin/requests").status)
        val me = both.get("/api/v1/auth/me").json!!
        assertEquals(listOf("MASTER", "SELLER"), me["roles"].values().map { it.asString() })
    }

    @Test
    fun `disabling an employee ends the open session and blocks sign-in`() {
        employee("adm3", StaffRole.ADMIN)
        val target = employee("sel3", StaffRole.SELLER)
        val admin = signedIn("adm3")
        val seller = signedIn("sel3")
        assertEquals(200, seller.get("/api/v1/admin/requests").status)

        val off = mapOf(
            "name" to "Seller",
            "roles" to listOf("SELLER"),
            "enabled" to false,
            "version" to target.version,
        )
        assertEquals(200, admin.put("/api/v1/admin/staff/${target.id}", off).status)
        assertEquals(401, seller.get("/api/v1/admin/requests").status)
        val credentials = mapOf("username" to "sel3", "password" to password)
        val again = client("10.7.9.1").post("/api/v1/auth/password", credentials)
        assertEquals(401, again.status)
    }

    @Test
    fun `the last administrator cannot drop the role`() {
        val only = employee("adm4", StaffRole.ADMIN)
        val admin = signedIn("adm4")
        val drop = mapOf("name" to "Admin", "roles" to listOf("SELLER"), "enabled" to true, "version" to only.version)
        val response = admin.put("/api/v1/admin/staff/${only.id}", drop)
        assertEquals(400, response.status)
        assertEquals("staff.last-admin", response.json!!["code"].asString())
        assertTrue(response.json!!["fields"].has("roles"))
        assertTrue(StaffRole.ADMIN in accounts.findById(only.id!!).get().roles)
    }

    @Test
    fun `two administrators disabling each other at once leave one administrator`() {
        val first = employee("adm5", StaffRole.ADMIN)
        val second = employee("adm6", StaffRole.ADMIN)
        val barrier = CyclicBarrier(2)
        fun disable(target: Account) = Callable {
            barrier.await()
            try {
                staff.update(target.id!!, StaffUpdate(target.fullName, setOf(StaffRole.ADMIN), false, null))
                true
            } catch (_: ApiException) {
                false
            }
        }
        val pool = Executors.newFixedThreadPool(2)
        val results = pool.invokeAll(listOf(disable(first), disable(second))).map { it.get() }
        pool.shutdown()
        assertEquals(1, results.count { it })
        assertEquals(1, accounts.findAll().count { it.enabled && StaffRole.ADMIN in it.roles })
    }
}
