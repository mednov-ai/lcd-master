package ru.lcdmaster

import java.time.Duration
import java.time.Instant
import java.util.UUID
import javax.sql.DataSource
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.system.CapturedOutput
import org.springframework.boot.test.system.OutputCaptureExtension
import org.springframework.security.crypto.password.PasswordEncoder
import tools.jackson.databind.JsonNode
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.identity.entity.Account
import ru.lcdmaster.identity.repo.AccountRepository
import ru.lcdmaster.orders.entity.OrderStatus
import ru.lcdmaster.orders.repo.RepairOrderRepository
import ru.lcdmaster.requests.entity.CancelReason
import ru.lcdmaster.requests.entity.RepairRequest
import ru.lcdmaster.requests.entity.RequestStatus
import ru.lcdmaster.requests.repo.RepairRequestRepository
import ru.lcdmaster.support.ApiClient
import ru.lcdmaster.support.IntegrationTest

/** Contact buttons, manual requests, reminders, response speed and message templates (request-contact-sla). */
@ExtendWith(OutputCaptureExtension::class)
class RequestContactIntegrationTest : IntegrationTest() {
    @Autowired lateinit var accounts: AccountRepository
    @Autowired lateinit var encoder: PasswordEncoder
    @Autowired lateinit var requests: RepairRequestRepository
    @Autowired lateinit var orders: RepairOrderRepository
    @Autowired lateinit var dataSource: DataSource

    private val password = "Contact-pass-42"
    private var address = 0

    private fun signedIn(username: String, vararg roles: StaffRole): ApiClient {
        if (accounts.findByUsernameIgnoreCase(username) == null) {
            val now = Instant.now()
            val account = Account(username, encoder.encode(password)!!, now, now, fullName = "Name of $username")
            account.roles = roles.toMutableSet()
            accounts.save(account)
        }
        address += 1
        val c = client("10.12.0.$address")
        val login = c.post("/api/v1/auth/password", mapOf("username" to username, "password" to password))
        assertEquals(200, login.status, login.body)
        c.refreshCsrf()
        return c
    }

    private fun saved(created: Instant, change: (RepairRequest) -> Unit = {}): UUID {
        val request = RepairRequest("+79165550100", "Ann", null, null, "Galaxy S23", created)
        change(request)
        return requests.saveAndFlush(request).id!!
    }

    /** Ids of one group of a reminders answer. */
    private fun items(groups: JsonNode, kind: String): List<String> {
        val group = groups.values().first { it["kind"].asString() == kind }
        return group["items"].values().map { it["id"].asString() }
    }

    private fun scalar(sql: String): String? = dataSource.connection.use { c ->
        c.createStatement().use { s ->
            val rs = s.executeQuery(sql)
            rs.next()
            rs.getString(1)
        }
    }

    @Test
    fun `the migration adds the columns and four templates`() {
        assertEquals("4", scalar("select count(*) from message_template"))
        val column = "select count(*) from information_schema.columns where table_name = "
        assertEquals("8", scalar("$column'repair_request' and column_name in ('contact_channel', 'taken_by_id', " +
            "'first_response_at', 'first_response_by_id', 'first_response_by_name', 'first_response_channel', " +
            "'last_contact_at', 'last_contact_channel')"))
        assertEquals("2", scalar("$column'repair_order' and column_name in ('contact_channel', 'last_contact_at')"))
    }

    @Test
    fun `the first contact takes a new request, the second one only goes into the history`(output: CapturedOutput) {
        val id = saved(Instant.now().minusSeconds(420))
        val first = signedIn("rc-seller1", StaffRole.SELLER)
        val second = signedIn("rc-seller2", StaffRole.SELLER)
        val taken = first.post("/api/v1/admin/requests/$id/contact", mapOf("channel" to "WHATSAPP"))
        assertEquals(200, taken.status, taken.body)
        assertEquals("IN_PROGRESS", taken.json!!["status"].asString())
        assertEquals("Name of rc-seller1", taken.json!!["takenByName"].asString())
        assertEquals("WHATSAPP", taken.json!!["lastContactChannel"].asString())

        val again = second.post("/api/v1/admin/requests/$id/contact", mapOf("channel" to "PHONE"))
        assertEquals("Name of rc-seller1", again.json!!["takenByName"].asString())
        val events = second.get("/api/v1/admin/requests/$id/events").json!!
        assertEquals(2, events.values().count { it["kind"].asString() == "CONTACT" })
        val request = requests.findById(id).get()
        val waited = Duration.between(request.createdAt, request.firstResponseAt).seconds
        assertTrue(waited in 420L..430L, "waited $waited s")
        assertFalse(output.all.contains("9165550100"))
    }

    @Test
    fun `a manual request is taken by its author at once, a master cannot make one`() {
        val seller = signedIn("rc-seller3", StaffRole.SELLER)
        val made = seller.post(
            "/api/v1/admin/requests",
            mapOf(
                "source" to "CALL", "phone" to "9255550101", "modelName" to "poco x6 neo",
                "contactChannel" to "TELEGRAM",
            ),
        )
        assertEquals(201, made.status, made.body)
        assertEquals("CALL", made.json!!["source"].asString())
        assertEquals("IN_PROGRESS", made.json!!["status"].asString())
        assertEquals("TELEGRAM", made.json!!["contactChannel"].asString())
        val created = Instant.parse(made.json!!["createdAt"].asString())
        assertEquals(created, Instant.parse(made.json!!["firstResponseAt"].asString()))
        val noSource = seller.post("/api/v1/admin/requests", mapOf("phone" to "9255550101"))
        assertEquals(400, noSource.status)
        assertTrue(noSource.json!!["fields"].has("source"))

        val master = signedIn("rc-master1", StaffRole.MASTER)
        val call = mapOf("source" to "CALL", "phone" to "9255550101")
        assertEquals(403, master.post("/api/v1/admin/requests", call).status)
        assertEquals(403, master.get("/api/v1/admin/requests/reminders").status)
    }

    @Test
    fun `reminders list silent customers until somebody contacts them`() {
        val now = Instant.now()
        val noShow = saved(now.minus(Duration.ofDays(1))) {
            it.status = RequestStatus.WAITING
            it.visitAt = now.minus(Duration.ofMinutes(70))
        }
        val notYet = saved(now.minus(Duration.ofDays(1))) {
            it.status = RequestStatus.WAITING
            it.visitAt = now.minus(Duration.ofMinutes(30))
        }
        val silent = saved(now.minus(Duration.ofDays(3))) {
            it.status = RequestStatus.IN_PROGRESS
            it.statusChangedAt = now.minus(Duration.ofHours(25))
        }
        val expensive = saved(now.minus(Duration.ofDays(3))) {
            it.status = RequestStatus.CANCELLED
            it.cancelReason = CancelReason.TOO_EXPENSIVE
            it.statusChangedAt = now.minus(Duration.ofDays(2))
        }
        val seller = signedIn("rc-seller4", StaffRole.SELLER)
        val response = seller.get("/api/v1/admin/requests/reminders")
        assertEquals(200, response.status, response.body)
        val groups = response.json!!
        fun ids(kind: String) = items(groups, kind)
        assertTrue(noShow.toString() in ids("NO_SHOW"))
        assertFalse(notYet.toString() in ids("NO_SHOW"))
        assertTrue(silent.toString() in ids("SILENT"))
        assertTrue(expensive.toString() in ids("EXPENSIVE"))

        seller.post("/api/v1/admin/requests/$noShow/contact", mapOf("channel" to "PHONE"))
        seller.post("/api/v1/admin/requests/$expensive/contact", mapOf("channel" to "WHATSAPP"))
        val after = seller.get("/api/v1/admin/requests/reminders").json!!
        fun idsAfter(kind: String) = items(after, kind)
        assertFalse(noShow.toString() in idsAfter("NO_SHOW"))
        assertFalse(expensive.toString() in idsAfter("EXPENSIVE"))
        assertTrue(silent.toString() in idsAfter("SILENT"))
    }

    @Test
    fun `waiting shows new requests and the norm, the report is for the administrator only`() {
        saved(Instant.now().minusSeconds(600))
        val seller = signedIn("rc-seller5", StaffRole.SELLER)
        val waiting = seller.get("/api/v1/admin/requests/waiting").json!!
        assertTrue(waiting["count"].asLong() >= 1)
        assertEquals(5, waiting["normMinutes"].asInt())
        assertTrue(waiting.has("oldestCreatedAt") && waiting.has("now"))
        assertEquals(403, seller.get("/api/v1/admin/requests/response-speed?period=WEEK").status)

        val admin = signedIn("rc-admin1", StaffRole.ADMIN)
        val report = admin.get("/api/v1/admin/requests/response-speed?period=DAY")
        assertEquals(200, report.status, report.body)
        assertEquals("DAY", report.json!!["period"].asString())
        assertTrue(report.json!!["total"].asInt() >= 1)
    }

    @Test
    fun `an order contact goes into its history and takes the order off the ready reminders`() {
        val seller = signedIn("rc-seller6", StaffRole.SELLER)
        val point = seller.get("/api/v1/admin/points").json!![0]["id"].asString()
        val made = seller.post(
            "/api/v1/admin/orders",
            mapOf("phone" to "89165550102", "pointId" to point, "deviceName" to "Honor X9b", "problem" to "Glass"),
        )
        val id = UUID.fromString(made.json!!["id"].asString())
        val order = orders.findById(id).get()
        order.status = OrderStatus.READY
        order.statusChangedAt = Instant.now().minus(Duration.ofDays(4))
        orders.saveAndFlush(order)
        val version = orders.findById(id).get().version
        fun ready() = items(seller.get("/api/v1/admin/orders/reminders").json!!, "READY")
        assertTrue(id.toString() in ready())

        val contacted = seller.post("/api/v1/admin/orders/$id/contact", mapOf("channel" to "TELEGRAM"))
        assertEquals(200, contacted.status, contacted.body)
        assertEquals(version, contacted.json!!["version"].asLong())
        val contacts = contacted.json!!["history"].values().filter { it["type"].asString() == "CONTACT" }
        assertEquals(listOf("TELEGRAM"), contacts.map { it["channel"].asString() })
        assertFalse(id.toString() in ready())

        val prefer = mapOf("channel" to "WHATSAPP", "version" to version)
        val channel = seller.post("/api/v1/admin/orders/$id/contact-channel", prefer)
        assertEquals("WHATSAPP", channel.json!!["contactChannel"].asString())
    }

    @Test
    fun `templates are read by every employee and changed by the administrator only`() {
        val master = signedIn("rc-master2", StaffRole.MASTER)
        val response = master.get("/api/v1/admin/message-templates")
        assertEquals(200, response.status, response.body)
        val list = response.json!!
        val kinds = list.values().map { it["kind"].asString() }
        assertEquals(listOf("ORDER_APPROVAL", "ORDER_PART", "ORDER_READY", "REQUEST"), kinds)
        val ready = list.values().first { it["kind"].asString() == "ORDER_READY" }
        val body = mapOf("body" to "{name}, {model}", "version" to ready["version"].asLong())
        assertEquals(403, master.put("/api/v1/admin/message-templates/ORDER_READY", body).status)

        val admin = signedIn("rc-admin2", StaffRole.ADMIN)
        val typo = admin.put("/api/v1/admin/message-templates/ORDER_READY", body + ("body" to "{nmae}"))
        assertEquals(400, typo.status)
        assertTrue(typo.json!!["fields"].has("body"))
        val saved = admin.put("/api/v1/admin/message-templates/ORDER_READY", body)
        assertEquals(200, saved.status, saved.body)
        val back = mapOf("body" to ready["body"].asString(), "version" to saved.json!!["version"].asLong())
        assertEquals(200, admin.put("/api/v1/admin/message-templates/ORDER_READY", back).status)
        assertEquals(409, admin.put("/api/v1/admin/message-templates/ORDER_READY", body).status)
    }
}
