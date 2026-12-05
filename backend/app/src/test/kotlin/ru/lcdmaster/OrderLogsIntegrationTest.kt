package ru.lcdmaster

import java.time.Instant
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.system.CapturedOutput
import org.springframework.boot.test.system.OutputCaptureExtension
import org.springframework.dao.DataIntegrityViolationException
import org.springframework.security.crypto.password.PasswordEncoder
import ru.lcdmaster.common.controller.ApiExceptionHandler
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.identity.entity.Account
import ru.lcdmaster.identity.repo.AccountRepository
import ru.lcdmaster.support.IntegrationTest

/** Phones, customer names and IMEI never reach the server log (specs/repair-orders, personal data). */
@ExtendWith(OutputCaptureExtension::class)
class OrderLogsIntegrationTest : IntegrationTest() {
    @Autowired lateinit var accounts: AccountRepository
    @Autowired lateinit var encoder: PasswordEncoder
    @Autowired lateinit var handler: ApiExceptionHandler

    private val phoneDigits = "9165559911"
    private val name = "Zinaida Logtest"
    private val imei = "357000000009911"

    private fun assertClean(output: CapturedOutput) {
        assertFalse(output.all.contains(phoneDigits), "phone in the log")
        assertFalse(output.all.contains(name), "name in the log")
        assertFalse(output.all.contains(imei), "IMEI in the log")
    }

    @Test
    fun `accepting, finding and listing orders logs no personal data`(output: CapturedOutput) {
        val now = Instant.now()
        val account = Account("log-seller", encoder.encode("Log-pass-42")!!, now, now, fullName = "Log Seller")
        account.roles = mutableSetOf(StaffRole.SELLER)
        accounts.save(account)
        val seller = client("10.50.0.1")
        seller.post("/api/v1/auth/password", mapOf("username" to "log-seller", "password" to "Log-pass-42"))
        seller.refreshCsrf()
        val point = seller.get("/api/v1/admin/points").json!![0]["id"].asString()

        val form = mapOf("phone" to "8$phoneDigits", "name" to name, "imei" to imei, "pointId" to point,
            "deviceName" to "Realme 11", "problem" to "Wet")
        val created = seller.post("/api/v1/admin/orders", form)
        assertEquals(201, created.status, created.body)
        val id = created.json!!["id"].asString()
        assertEquals(200, seller.post("/api/v1/admin/customers/lookup", mapOf("phone" to "+7$phoneDigits")).status)
        assertEquals(200, seller.get("/api/v1/admin/orders/$id").status)
        assertEquals(200, seller.get("/api/v1/admin/orders?q=$imei").status)
        val bad = seller.post("/api/v1/admin/orders", form + ("phone" to "8$phoneDigits-0000"))
        assertEquals(400, bad.status)
        assertClean(output)
    }

    @Test
    fun `a database error is logged without the values from its message`(output: CapturedOutput) {
        val error = DataIntegrityViolationException("duplicate key: Key (phone)=(+7$phoneDigits) name $name")
        assertEquals(409, handler.database(error).statusCode.value())
        assertClean(output)
    }
}
