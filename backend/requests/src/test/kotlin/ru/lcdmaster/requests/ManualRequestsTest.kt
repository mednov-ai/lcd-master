package ru.lcdmaster.requests

import io.mockk.every
import io.mockk.mockk
import io.mockk.slot
import io.mockk.verify
import java.time.Clock
import java.time.Instant
import java.time.ZoneOffset
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.context.ApplicationEventPublisher
import ru.lcdmaster.common.contract.CatalogSnapshots
import ru.lcdmaster.common.contract.ServicePoints
import ru.lcdmaster.common.contract.StaffDirectory
import ru.lcdmaster.common.contract.StaffMember
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.common.error.ApiException
import ru.lcdmaster.dto.ContactChannel
import ru.lcdmaster.dto.PriceSnapshot
import ru.lcdmaster.requests.dto.ManualRequestForm
import ru.lcdmaster.requests.dto.ManualSource
import ru.lcdmaster.requests.entity.RepairRequest
import ru.lcdmaster.requests.entity.RequestSource
import ru.lcdmaster.requests.entity.RequestStatus
import ru.lcdmaster.requests.repo.RepairRequestRepository
import ru.lcdmaster.requests.service.ManualRequests
import ru.lcdmaster.requests.service.RequestActions
import ru.lcdmaster.requests.service.RequestHistory
import ru.lcdmaster.requests.service.RequestResponses
import ru.lcdmaster.requests.service.RequestService

class ManualRequestsTest {
    private val repo = mockk<RepairRequestRepository>()
    private val catalog = mockk<CatalogSnapshots>()
    private val history = mockk<RequestHistory>(relaxed = true)
    private val staff = mockk<StaffDirectory>()
    private val events = mockk<ApplicationEventPublisher>(relaxed = true)
    private val clock = Clock.fixed(Instant.parse("2026-12-16T09:00:00Z"), ZoneOffset.UTC)
    private val responses = RequestResponses()
    private val actions = RequestActions(repo, history, staff, ServicePoints { null }, clock, events, responses)
    private val manual = ManualRequests(
        repo, catalog, actions, responses, history, mockk<RequestService>(relaxed = true), clock,
    )
    private val saved = slot<RepairRequest>()

    init {
        every { staff.byUsername("olga") } returns StaffMember(uid(50), "olga", "Olga", setOf(StaffRole.SELLER))
        every { repo.saveAndFlush(capture(saved)) } answers { saved.captured.also { it.id = uid(1) } }
    }

    @Test
    fun `a call becomes a request in work, taken by its author, answered at once and not announced`() {
        every { catalog.snapshotById(uid(7), emptyList()) } returns PriceSnapshot(uid(7), "POCO X6 Pro", emptyList())
        val form = ManualRequestForm(
            ManualSource.CALL, "9250000000", "Olga K", uid(7), null, ContactChannel.WHATSAPP, "Does not turn on",
        )
        manual.create(form, "olga")
        val request = saved.captured
        assertEquals(RequestSource.CALL, request.source)
        assertEquals(RequestStatus.IN_PROGRESS, request.status)
        assertEquals("+79250000000", request.phone)
        assertEquals("POCO X6 Pro", request.modelName)
        assertEquals(uid(50), request.takenById)
        assertEquals(request.createdAt, request.firstResponseAt)
        assertEquals(ContactChannel.WHATSAPP, request.contactChannel)
        verify { history.created(request, "Olga") }
        verify(exactly = 0) { events.publishEvent(any<Any>()) }
    }

    @Test
    fun `a model that is not in the catalog is kept as typed`() {
        val form = ManualRequestForm(ManualSource.WALK_IN, "+7 925 000-00-00", modelName = " poco x6 neo ")
        manual.create(form, "olga")
        assertEquals("poco x6 neo", saved.captured.modelName)
        assertNull(saved.captured.modelId)
    }

    @Test
    fun `a wrong phone or two models are field errors`() {
        val badPhone = ManualRequestForm(ManualSource.MESSAGE, "12345")
        val phone = assertThrows<ApiException> { manual.create(badPhone, "olga") }
        assertEquals(Metadata.Errors.PHONE_INVALID, phone.fields["phone"])
        val both = ManualRequestForm(ManualSource.MESSAGE, "9250000000", modelId = uid(7), modelName = "X")
        val model = assertThrows<ApiException> { manual.create(both, "olga") }
        assertEquals(Metadata.Errors.MODEL_BOTH, model.fields["modelName"])
    }
}
