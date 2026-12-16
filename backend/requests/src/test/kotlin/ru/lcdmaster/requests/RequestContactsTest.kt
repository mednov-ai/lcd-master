package ru.lcdmaster.requests

import io.mockk.every
import io.mockk.mockk
import io.mockk.verify
import java.time.Clock
import java.time.Instant
import java.time.ZoneOffset
import java.util.Optional
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.context.ApplicationEventPublisher
import org.springframework.orm.ObjectOptimisticLockingFailureException
import org.springframework.transaction.PlatformTransactionManager
import ru.lcdmaster.common.contract.ServicePoints
import ru.lcdmaster.common.contract.StaffDirectory
import ru.lcdmaster.common.contract.StaffMember
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.dto.ContactChannel
import ru.lcdmaster.dto.RepairRequestStatusChanged
import ru.lcdmaster.requests.entity.RepairRequest
import ru.lcdmaster.requests.entity.RequestEventVia
import ru.lcdmaster.requests.entity.RequestStatus
import ru.lcdmaster.requests.repo.RepairRequestRepository
import ru.lcdmaster.requests.service.RequestActions
import ru.lcdmaster.requests.service.RequestContacts
import ru.lcdmaster.requests.service.RequestHistory
import ru.lcdmaster.requests.service.RequestResponses
import ru.lcdmaster.requests.service.RequestService

class RequestContactsTest {
    private val repo = mockk<RepairRequestRepository>()
    private val history = mockk<RequestHistory>(relaxed = true)
    private val staff = mockk<StaffDirectory>()
    private val clock = Clock.fixed(Instant.parse("2026-12-16T09:07:00Z"), ZoneOffset.UTC)
    private val events = mockk<ApplicationEventPublisher>(relaxed = true)
    private val views = mockk<RequestService>(relaxed = true)
    private val responses = RequestResponses()
    private val actions = RequestActions(repo, history, staff, ServicePoints { null }, clock, events, responses)
    private val contacts = RequestContacts(
        repo, actions, responses, history, clock, views, mockk<PlatformTransactionManager>(relaxed = true),
    )

    init {
        every { staff.byUsername("marat") } returns StaffMember(uid(50), "marat", "Marat", setOf(StaffRole.SELLER))
        every { staff.byUsername("irina") } returns StaffMember(uid(51), "irina", "Irina", setOf(StaffRole.SELLER))
    }

    private fun request(status: RequestStatus): RepairRequest {
        val request = RepairRequest("+79161234567", "Ann", null, null, null, Instant.parse("2026-12-16T09:00:00Z"))
        request.id = uid(1)
        request.status = status
        every { repo.findById(uid(1)) } returns Optional.of(request)
        every { repo.saveAndFlush(request) } returns request
        return request
    }

    @Test
    fun `a contact button takes a new request and answers it in 7 minutes`() {
        val request = request(RequestStatus.NEW)
        contacts.contact(uid(1), ContactChannel.WHATSAPP, "marat")
        assertEquals(RequestStatus.IN_PROGRESS, request.status)
        assertEquals("Marat", request.takenByName)
        assertEquals(uid(50), request.takenById)
        assertEquals(clock.instant(), request.firstResponseAt)
        assertEquals(ContactChannel.WHATSAPP, request.firstResponseChannel)
        assertEquals(ContactChannel.WHATSAPP, request.lastContactChannel)
        verify { history.status(request, "Marat", RequestEventVia.ADMIN, Metadata.Events.TAKE) }
        verify { history.contact(request, "Marat", ContactChannel.WHATSAPP) }
        verify { events.publishEvent(any<RepairRequestStatusChanged>()) }
    }

    @Test
    fun `a contact on a request someone leads only goes into the history`() {
        val request = request(RequestStatus.IN_PROGRESS)
        request.takenByName = "Marat"
        request.takenById = uid(50)
        val answered = Instant.parse("2026-12-16T09:03:00Z")
        request.firstResponseAt = answered
        contacts.contact(uid(1), ContactChannel.PHONE, "irina")
        assertEquals("Marat", request.takenByName)
        assertEquals(answered, request.firstResponseAt)
        assertEquals(clock.instant(), request.lastContactAt)
        verify { history.contact(request, "Irina", ContactChannel.PHONE) }
        verify(exactly = 0) { events.publishEvent(any<Any>()) }
    }

    @Test
    fun `the loser of a race still gets his contact written`() {
        val request = request(RequestStatus.NEW)
        var first = true
        every { repo.saveAndFlush(request) } answers {
            if (first) {
                first = false
                request.status = RequestStatus.IN_PROGRESS
                request.takenByName = "Marat"
                throw ObjectOptimisticLockingFailureException(RepairRequest::class.java, uid(1))
            }
            request
        }
        contacts.contact(uid(1), ContactChannel.TELEGRAM, "irina")
        assertEquals("Marat", request.takenByName)
        verify(exactly = 2) { history.contact(request, "Irina", ContactChannel.TELEGRAM) }
    }

    @Test
    fun `the preferred way is kept with a version check`() {
        val request = request(RequestStatus.NEW)
        contacts.channel(uid(1), ContactChannel.TELEGRAM, 0)
        assertEquals(ContactChannel.TELEGRAM, request.contactChannel)
    }
}
