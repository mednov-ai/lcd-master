package ru.lcdmaster

import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.assertThrows
import ru.lcdmaster.common.entity.StaffRole
import io.mockk.every
import io.mockk.mockk
import java.nio.file.Files
import java.time.Instant
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.ApplicationArguments
import org.springframework.boot.test.system.CapturedOutput
import org.springframework.boot.test.system.OutputCaptureExtension
import org.springframework.context.ConfigurableApplicationContext
import org.springframework.mock.env.MockEnvironment
import ru.lcdmaster.identity.entity.WebAuthnCredentialRow
import ru.lcdmaster.identity.entity.WebAuthnUserRow
import ru.lcdmaster.identity.repo.AccountRepository
import ru.lcdmaster.identity.repo.AuthAttemptRepository
import ru.lcdmaster.identity.repo.WebAuthnCredentialRowRepository
import ru.lcdmaster.identity.repo.WebAuthnUserRowRepository
import ru.lcdmaster.identity.service.AdminBootstrapper
import ru.lcdmaster.identity.service.BootstrapAdminRunner
import ru.lcdmaster.identity.service.BootstrapResult
import ru.lcdmaster.support.IntegrationTest

@ExtendWith(OutputCaptureExtension::class)
class AuthIntegrationTest : IntegrationTest() {
    @Autowired lateinit var bootstrapper: AdminBootstrapper
    @Autowired lateinit var accounts: AccountRepository
    @Autowired lateinit var attempts: AuthAttemptRepository
    @Autowired lateinit var users: WebAuthnUserRowRepository
    @Autowired lateinit var credentials: WebAuthnCredentialRowRepository

    private val password = "Correct-horse-42"

    private fun admin(username: String): String {
        val file = Files.createTempFile("pw", ".txt")
        Files.writeString(file, password + "\n")
        bootstrapper.bootstrap(username, file)
        return username
    }

    @BeforeEach
    fun clean() {
        attempts.deleteAll()
    }

    @Test
    fun `bootstrap creates admin once and never prints password`(output: CapturedOutput) {
        val file = Files.createTempFile("pw", ".txt")
        Files.writeString(file, "First-password-1\n")
        val context = mockk<ConfigurableApplicationContext>()
        every { context.environment } returns MockEnvironment()
            .withProperty("lcd.bootstrap-admin", "boss")
            .withProperty("lcd.bootstrap-password-file", file.toString())
            .withProperty("lcd.bootstrap-exit", "false")
        BootstrapAdminRunner(bootstrapper, context).run(mockk<ApplicationArguments>())
        val hash = accounts.findByUsernameIgnoreCase("boss")!!.passwordHash

        Files.writeString(file, "Second-password-2\n")
        assertEquals(BootstrapResult.ALREADY_EXISTS, bootstrapper.bootstrap("boss", file))
        assertEquals(hash, accounts.findByUsernameIgnoreCase("boss")!!.passwordHash)
        assertFalse(output.all.contains("First-password-1"))
        assertFalse(output.all.contains("Second-password-2"))
    }

    @Test
    fun `bootstrap gives the listed roles and never an admin without ADMIN`() {
        val file = Files.createTempFile("pw", ".txt")
        Files.writeString(file, "All-roles-pass-1\n")
        val context = mockk<ConfigurableApplicationContext>()
        every { context.environment } returns MockEnvironment()
            .withProperty("lcd.bootstrap-admin", "allroles")
            .withProperty("lcd.bootstrap-password-file", file.toString())
            .withProperty("lcd.bootstrap-roles", "ADMIN, MASTER,SELLER")
            .withProperty("lcd.bootstrap-exit", "false")
        BootstrapAdminRunner(bootstrapper, context).run(mockk<ApplicationArguments>())
        assertEquals(
            setOf(StaffRole.ADMIN, StaffRole.MASTER, StaffRole.SELLER),
            accounts.findByUsernameIgnoreCase("allroles")!!.roles.toSet(),
        )
        assertThrows<IllegalArgumentException> {
            bootstrapper.bootstrap("nobody", file, setOf(StaffRole.SELLER))
        }
        assertNull(accounts.findByUsernameIgnoreCase("nobody"))
    }

    @Test
    fun `password login without passkeys gives full session and admin access`() {
        admin("anna")
        val c = client("10.1.0.1")
        assertEquals(401, c.get("/api/v1/admin/brands").status)
        val login = c.post("/api/v1/auth/password", mapOf("username" to "anna", "password" to password))
        assertEquals(200, login.status)
        assertEquals("FULL", login.json!!["stage"].asString())
        assertEquals(0, login.json!!["passkeys"].asInt())
        assertEquals(200, c.get("/api/v1/admin/brands").status)
        assertEquals(listOf("LCDSESSION"), c.cookieNames().filter { it == "LCDSESSION" })
    }

    @Test
    fun `wrong password gives generic message`() {
        admin("boris")
        val c = client("10.1.0.2")
        val wrongPassword = c.post("/api/v1/auth/password", mapOf("username" to "boris", "password" to "nope-nope"))
        val unknownUser = c.post("/api/v1/auth/password", mapOf("username" to "nobody", "password" to "nope-nope"))
        assertEquals(401, wrongPassword.status)
        assertEquals(wrongPassword.json!!["message"], unknownUser.json!!["message"])
        assertEquals("auth.bad-credentials", wrongPassword.json!!["code"].asString())
    }

    @Test
    fun `ten failures block login even with correct password`() {
        admin("vera")
        repeat(10) { i ->
            client("10.2.0.$i").post("/api/v1/auth/password", mapOf("username" to "vera", "password" to "bad-$i"))
        }
        val blocked = client("10.2.1.1").post("/api/v1/auth/password", mapOf("username" to "vera", "password" to password))
        assertEquals(429, blocked.status)
    }

    @Test
    fun `password alone signs in an account with a passkey`() {
        admin("gleb")
        val userId = "dXNlci1nbGVi"
        users.save(WebAuthnUserRow(userId, "gleb", "gleb"))
        credentials.save(
            WebAuthnCredentialRow(
                "Y3JlZC1nbGVi", userId, "public-key", byteArrayOf(1, 2, 3), 0, true, false, false, null, null, null,
                "Phone", Instant.now(), Instant.now(),
            )
        )
        val c = client("10.1.0.3")
        val login = c.post("/api/v1/auth/password", mapOf("username" to "gleb", "password" to password))
        assertEquals("FULL", login.json!!["stage"].asString())
        assertEquals(1, login.json!!["passkeys"].asInt())
        assertEquals("FULL", c.get("/api/v1/auth/me").json!!["stage"].asString())
        assertEquals(200, c.get("/api/v1/admin/brands").status)
    }

    @Test
    fun `passkey sign-in needs no password and rejects a forged signature`() {
        admin("ilya2")
        val userId = "dXNlci1pbHlhMg"
        users.save(WebAuthnUserRow(userId, "ilya2", "ilya2"))
        credentials.save(
            WebAuthnCredentialRow(
                "Y3JlZC1pbHlhMg", userId, "public-key", byteArrayOf(1, 2, 3), 0, true, false, false, null, null, null,
                "Phone", Instant.now(), Instant.now(),
            )
        )
        val c = client("10.1.0.9")
        val options = c.post("/api/v1/auth/passkey/options")
        assertEquals(200, options.status)
        assertEquals("localhost", options.json!!["rpId"].asString())
        val allowed = options.json!!["allowCredentials"]
        assertTrue(allowed == null || allowed.isNull || allowed.size() == 0)
        val bogus = """{"credential":{"id":"Y3JlZC1pbHlhMg","rawId":"Y3JlZC1pbHlhMg","type":"public-key",
            "response":{"authenticatorData":"AAAA","clientDataJSON":"e30","signature":"AAAA","userHandle":"dXNlci1pbHlhMg"},
            "clientExtensionResults":{},"authenticatorAttachment":"platform"}}"""
        assertEquals(401, c.post("/api/v1/auth/passkey", bogus).status)
        assertEquals("ANONYMOUS", c.get("/api/v1/auth/me").json!!["stage"].asString())
        assertEquals(401, c.get("/api/v1/admin/brands").status)
    }

    @Test
    fun `changing request without csrf token is rejected`() {
        admin("dina")
        val c = client("10.1.0.4")
        c.post("/api/v1/auth/password", mapOf("username" to "dina", "password" to password))
        val noToken = c.post("/api/v1/admin/brands", mapOf("name" to "Nokia"), withCsrf = false)
        assertEquals(403, noToken.status)
        assertEquals(201, c.post("/api/v1/admin/brands", mapOf("name" to "Nokia")).status)
    }

    @Test
    fun `logout ends session on server`() {
        admin("egor")
        val c = client("10.1.0.5")
        c.post("/api/v1/auth/password", mapOf("username" to "egor", "password" to password))
        val oldSession = c.cookie("LCDSESSION")!!
        assertEquals(204, c.post("/api/v1/auth/logout").status)
        val replay = client("10.1.0.6")
        replay.send("GET", "/api/v1/auth/me", null) // fill the cookie store
        val raw = java.net.http.HttpClient.newHttpClient().send(
            java.net.http.HttpRequest.newBuilder(java.net.URI.create("$root/api/v1/admin/brands"))
                .header("Cookie", "LCDSESSION=$oldSession").build(),
            java.net.http.HttpResponse.BodyHandlers.ofString(),
        )
        assertEquals(401, raw.statusCode())
    }

    @Test
    fun `password change revokes other sessions`() {
        admin("zoya")
        val first = client("10.1.0.7")
        val second = client("10.1.0.8")
        first.post("/api/v1/auth/password", mapOf("username" to "zoya", "password" to password))
        second.post("/api/v1/auth/password", mapOf("username" to "zoya", "password" to password))
        val change = first.post("/api/v1/admin/security/password", mapOf("current" to password, "next" to "Brand-new-pass-7"))
        assertEquals(200, change.status)
        assertEquals("FULL", change.json!!["stage"].asString())
        assertEquals(200, first.get("/api/v1/admin/brands").status)
        assertEquals(401, second.get("/api/v1/admin/brands").status)
        assertNotEquals(password, "Brand-new-pass-7")
    }

    @Test
    fun `last passkey cannot be deleted without password`() {
        admin("ilya")
        val c = client("10.1.0.9")
        c.post("/api/v1/auth/password", mapOf("username" to "ilya", "password" to password))
        val userId = "dXNlci1pbHlh"
        users.save(WebAuthnUserRow(userId, "ilya", "ilya"))
        credentials.save(
            WebAuthnCredentialRow(
                "Y3JlZC1pbHlh", userId, "public-key", byteArrayOf(1), 0, true, false, false, null, null, null,
                "Laptop", Instant.now(), Instant.now(),
            )
        )
        assertEquals("Laptop", c.get("/api/v1/admin/security/passkeys").json!![0]["label"].asString())
        assertEquals(403, c.delete("/api/v1/admin/security/passkeys/Y3JlZC1pbHlh", mapOf("password" to "wrong")).status)
        assertEquals(204, c.delete("/api/v1/admin/security/passkeys/Y3JlZC1pbHlh", mapOf("password" to password)).status)
    }
}
