package ru.lcdmaster.requests

import com.ninjasquad.springmockk.MockkBean
import io.mockk.every
import io.mockk.mockk
import io.mockk.slot
import io.mockk.verify
import java.time.Clock
import java.time.Instant
import java.time.ZoneOffset
import java.util.Optional
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.context.ApplicationEventPublisher
import org.springframework.context.annotation.Import
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.post
import ru.lcdmaster.common.contract.CatalogSnapshots
import ru.lcdmaster.dto.ContactChannel
import ru.lcdmaster.dto.PriceSnapshot
import ru.lcdmaster.dto.RepairRequestCreated
import ru.lcdmaster.dto.RepairRequestStatusChanged
import ru.lcdmaster.dto.SnapshotItem
import ru.lcdmaster.common.error.ApiException
import ru.lcdmaster.requests.entity.RepairRequest
import ru.lcdmaster.requests.entity.RequestStatus
import ru.lcdmaster.requests.repo.RepairRequestRepository
import ru.lcdmaster.requests.service.RequestHistory
import ru.lcdmaster.requests.service.RequestOrders
import ru.lcdmaster.requests.service.RequestResponses
import ru.lcdmaster.requests.entity.RequestEventVia
import ru.lcdmaster.requests.service.RequestService
import ru.lcdmaster.common.util.normalizeRussianPhone
import ru.lcdmaster.requests.controller.PublicRequestController
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.requests.dto.RequestAccepted
import ru.lcdmaster.requests.dto.RequestForm

class RequestServiceTest {
    private val repo = mockk<RepairRequestRepository>()
    private val catalog = mockk<CatalogSnapshots>()
    private val clock = Clock.fixed(Instant.parse("2026-12-04T10:00:00Z"), ZoneOffset.UTC)
    private val messages = mockk<Messages> { every { get(any(), *anyVararg()) } returns "text" }
    private val events = mockk<ApplicationEventPublisher>(relaxed = true)
    private val service = RequestService(repo, catalog, clock, messages, events)

    @Test
    fun `phones are normalized to E164`() {
        assertEquals("+79161234567", normalizeRussianPhone("8 (916) 123-45-67"))
        assertEquals("+79161234567", normalizeRussianPhone("+7 916 123 45 67"))
        assertEquals("+79161234567", normalizeRussianPhone("9161234567"))
        assertEquals("+74951234567", normalizeRussianPhone("84951234567"))
        assertNull(normalizeRussianPhone("12345"))
        assertNull(normalizeRussianPhone("+1 916 123 45 67"))
        assertNull(normalizeRussianPhone("8916abc4567"))
    }

    @Test
    fun `request stores snapshot of model and prices`() {
        every { catalog.snapshot("apple-iphone-13", listOf(uid(2))) } returns
            PriceSnapshot(uid(7), "Apple iPhone 13", listOf(SnapshotItem(uid(2), "Screen", 4990)))
        val saved = slot<RepairRequest>()
        every { repo.save(capture(saved)) } answers { saved.captured.apply { id = uid(1) } }

        val form = RequestForm(
            phone = "89161234567", modelSlug = "apple-iphone-13", serviceIds = listOf(uid(2)), consent = true,
        )
        service.submit(form, "1.1.1.1")

        assertEquals("+79161234567", saved.captured.phone)
        assertEquals("Apple iPhone 13", saved.captured.modelName)
        assertEquals(4990, saved.captured.items.single().priceRub)
        val created = slot<RepairRequestCreated>()
        verify { events.publishEvent(capture(created)) }
        assertEquals(uid(1), created.captured.request.id)
        assertEquals("NEW", created.captured.request.status)
        assertEquals("Screen", created.captured.request.items.single().serviceName)
    }

    @Test
    fun `services without model are rejected`() {
        val e = assertThrows<ApiException> {
            service.submit(RequestForm(phone = "89161234567", serviceIds = listOf(uid(2)), consent = true), "1.1.1.2")
        }
        assertEquals("modelSlug", e.fields.keys.single())
    }

    @Test
    fun `the contact channel chosen by the visitor is stored`() {
        val saved = slot<RepairRequest>()
        every { repo.save(capture(saved)) } answers { saved.captured.apply { id = uid(1) } }

        val form = RequestForm(phone = "89161234567", consent = true, contactChannel = ContactChannel.WHATSAPP)
        service.submit(form, "1.1.1.4")
        assertEquals(ContactChannel.WHATSAPP, saved.captured.contactChannel)

        service.submit(RequestForm(phone = "89161234567", consent = true), "1.1.1.5")
        assertNull(saved.captured.contactChannel)
    }

    @Test
    fun `honeypot is not saved`() {
        service.submit(RequestForm(phone = "x", website = "http://spam"), "1.1.1.3")
        verify(exactly = 0) { repo.save(any()) }
        verify(exactly = 0) { events.publishEvent(any<Any>()) }
    }
}

class RequestOrdersTest {
    private val repo = mockk<RepairRequestRepository>()
    private val clock = Clock.fixed(Instant.parse("2026-12-04T10:00:00Z"), ZoneOffset.UTC)
    private val events = mockk<ApplicationEventPublisher>(relaxed = true)
    private val history = mockk<RequestHistory>(relaxed = true)
    private val orders = RequestOrders(repo, clock, events, history, RequestResponses())

    private fun request(status: RequestStatus): RepairRequest {
        val request = RepairRequest("+79161234567", "Ann", null, null, null, clock.instant())
        request.id = uid(1)
        request.status = status
        every { repo.findById(uid(1)) } returns Optional.of(request)
        every { repo.saveAndFlush(request) } returns request
        return request
    }

    @Test
    fun `take moves a new request into work and announces it`() {
        val request = request(RequestStatus.NEW)
        assertTrue(orders.take(uid(1), uid(50), "Olga"))
        assertEquals(RequestStatus.IN_PROGRESS, request.status)
        assertEquals("Olga", request.takenByName)
        assertEquals("Olga", orders.takenBy(uid(1)))
        assertEquals(uid(50), request.takenById)
        assertEquals(clock.instant(), request.firstResponseAt)
        assertEquals(uid(50), request.firstResponseById)
        assertNull(request.firstResponseChannel)
        verify {
            events.publishEvent(
                match<RepairRequestStatusChanged> {
                    it.request.status == "IN_PROGRESS" && it.request.takenBy == "Olga"
                },
            )
        }
    }

    @Test
    fun `a request that is no longer new is not taken again`() {
        val request = request(RequestStatus.IN_PROGRESS)
        request.takenByName = "Olga"
        assertFalse(orders.take(uid(1), uid(51), "Ivan"))
        assertEquals("Olga", request.takenByName)
        verify(exactly = 0) { repo.saveAndFlush(any()) }
        verify(exactly = 0) { events.publishEvent(any<Any>()) }
    }

    @Test
    fun `an unknown request is not taken`() {
        every { repo.findById(uid(9)) } returns Optional.empty()
        assertFalse(orders.take(uid(9), uid(50), "Olga"))
    }

    @Test
    fun `an order made from a request announces the request as done with the number in the history`() {
        val request = request(RequestStatus.WAITING)
        orders.linkOrder(uid(1), uid(5), "Z-FOX-07", uid(50), "Olga")
        assertEquals("Z-FOX-07", request.orderNumber)
        assertEquals(uid(50), request.firstResponseById)
        verify { history.status(request, "Olga", RequestEventVia.ADMIN, Metadata.Events.ORDER, "Z-FOX-07") }
        verify {
            events.publishEvent(
                match<RepairRequestStatusChanged> {
                    it.request.status == "DONE" && it.request.orderNumber == "Z-FOX-07"
                },
            )
        }
    }

    @Test
    fun `no order from a refused request`() {
        request(RequestStatus.CANCELLED)
        val e = assertThrows<ApiException> { orders.linkOrder(uid(1), uid(5), "Z-FOX-07", uid(50), "Olga") }
        assertEquals("requestId", e.fields.keys.single())
        assertThrows<ApiException> { orders.draft(uid(1)) }
    }

    @Test
    fun `taken in Telegram goes into the history`() {
        val request = request(RequestStatus.NEW)
        orders.take(uid(1), uid(50), "Olga")
        verify { history.status(request, "Olga", RequestEventVia.TELEGRAM, Metadata.Events.TAKE_TELEGRAM) }
    }
}

@SpringBootApplication(scanBasePackages = ["ru.lcdmaster"])
class RequestsTestApp

@Import(Messages::class)
@WebMvcTest(PublicRequestController::class)
@AutoConfigureMockMvc(addFilters = false)
class PublicRequestControllerTest(@Autowired val mvc: MockMvc) {
    @MockkBean lateinit var requests: RequestService

    @Test
    fun `valid form returns 201`() {
        every { requests.submit(any(), any()) } returns RequestAccepted(uid(1), "accepted")
        mvc.post("/api/v1/requests") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"phone":"89161234567","consent":true}"""
        }.andExpect { status { isCreated() } }
    }

    @Test
    fun `too long comment is a field error`() {
        mvc.post("/api/v1/requests") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"phone":"89161234567","consent":true,"comment":"${"x".repeat(1001)}"}"""
        }.andExpect {
            status { isBadRequest() }
            jsonPath("$.fields.comment") { exists() }
        }
    }
}
