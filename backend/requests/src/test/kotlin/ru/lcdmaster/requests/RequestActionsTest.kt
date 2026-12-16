package ru.lcdmaster.requests

import io.mockk.every
import io.mockk.mockk
import io.mockk.verify
import java.time.Clock
import java.time.Instant
import java.time.ZoneOffset
import java.util.Optional
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.context.ApplicationEventPublisher
import org.springframework.http.HttpStatus
import ru.lcdmaster.common.contract.ServicePoints
import ru.lcdmaster.common.contract.StaffDirectory
import ru.lcdmaster.common.contract.StaffMember
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.common.error.ApiException
import ru.lcdmaster.dto.RepairRequestStatusChanged
import ru.lcdmaster.requests.dto.CancelForm
import ru.lcdmaster.requests.dto.VisitForm
import ru.lcdmaster.requests.entity.CancelReason
import ru.lcdmaster.requests.entity.RepairRequest
import ru.lcdmaster.requests.entity.RequestEventVia
import ru.lcdmaster.requests.entity.RequestStatus
import ru.lcdmaster.requests.repo.RepairRequestRepository
import ru.lcdmaster.requests.service.RequestActions
import ru.lcdmaster.requests.service.RequestHistory
import ru.lcdmaster.requests.service.RequestResponses

class RequestActionsTest {
    private val repo = mockk<RepairRequestRepository>()
    private val history = mockk<RequestHistory>(relaxed = true)
    private val staff = mockk<StaffDirectory>()
    private val points = ServicePoints { if (it == uid(40)) "Sovkhoznaya 18" else null }
    /** 11.12 12:00 in Moscow. */
    private val clock = Clock.fixed(Instant.parse("2026-12-11T09:00:00Z"), ZoneOffset.UTC)
    private val events = mockk<ApplicationEventPublisher>(relaxed = true)
    private val actions = RequestActions(repo, history, staff, points, clock, events, RequestResponses())

    init {
        every { staff.byUsername("olga") } returns StaffMember(uid(50), "olga", "Olga", setOf(StaffRole.SELLER))
        every { history.visitTime(any()) } returns "12.12 15:00"
        every { history.reason(any()) } answers { "reason-" + firstArg<CancelReason>().name }
    }

    private fun request(status: RequestStatus): RepairRequest {
        val request = RepairRequest("+79161234567", "Ann", null, null, null, clock.instant())
        request.id = uid(1)
        request.status = status
        every { repo.findById(uid(1)) } returns Optional.of(request)
        every { repo.saveAndFlush(request) } returns request
        return request
    }

    private fun code(block: () -> Unit): String = assertThrows<ApiException> { block() }.code

    private fun fieldCode(field: String, block: () -> Unit): String? =
        assertThrows<ApiException> { block() }.fields[field]

    @Test
    fun `take records the account name and goes into the history`() {
        val request = request(RequestStatus.NEW)
        actions.take(uid(1), 0, "olga")
        assertEquals(RequestStatus.IN_PROGRESS, request.status)
        assertEquals("Olga", request.takenByName)
        verify { history.status(request, "Olga", RequestEventVia.ADMIN, Metadata.Events.TAKE) }
        verify { events.publishEvent(match<RepairRequestStatusChanged> { it.request.takenBy == "Olga" }) }
    }

    @Test
    fun `a wrong transition or an old version changes nothing`() {
        request(RequestStatus.DONE)
        assertEquals(Metadata.Errors.TRANSITION, code { actions.take(uid(1), 0, "olga") })
        val visit = VisitForm(0, Instant.parse("2026-12-12T12:00:00Z"), uid(40))
        assertEquals(Metadata.Errors.TRANSITION, code { actions.visit(uid(1), visit, "olga") })
        request(RequestStatus.CANCELLED)
        assertEquals(Metadata.Errors.TRANSITION, code { actions.take(uid(1), 0, "olga") })
        request(RequestStatus.NEW)
        assertEquals(ru.lcdmaster.common.Metadata.Errors.STALE, code { actions.take(uid(1), 3, "olga") })
        verify(exactly = 0) { repo.saveAndFlush(any()) }
    }

    @Test
    fun `a visit keeps the time and the point, a move replaces them`() {
        val request = request(RequestStatus.IN_PROGRESS)
        val at = Instant.parse("2026-12-12T12:00:00Z")
        actions.visit(uid(1), VisitForm(0, at, uid(40)), "olga")
        assertEquals(RequestStatus.WAITING, request.status)
        assertEquals(at, request.visitAt)
        assertEquals("Sovkhoznaya 18", request.visitPointName)
        assertEquals("Olga", request.takenByName)
        verify {
            history.status(
                request, "Olga", RequestEventVia.ADMIN, Metadata.Events.VISIT, "12.12 15:00", "Sovkhoznaya 18",
            )
        }

        val later = Instant.parse("2026-12-13T12:00:00Z")
        actions.visit(uid(1), VisitForm(0, later, uid(40)), "olga")
        assertEquals(later, request.visitAt)
    }

    @Test
    fun `a visit in the past, too far or at an unknown point is a field error`() {
        request(RequestStatus.IN_PROGRESS)
        val yesterday = VisitForm(0, Instant.parse("2026-12-10T12:00:00Z"), uid(40))
        assertEquals(Metadata.Errors.VISIT_PAST, fieldCode("visitAt") { actions.visit(uid(1), yesterday, "olga") })
        val earlierToday = VisitForm(0, Instant.parse("2026-12-10T22:00:00Z"), uid(40))
        actions.visit(uid(1), earlierToday, "olga")
        val far = VisitForm(0, Instant.parse("2027-03-01T12:00:00Z"), uid(40))
        assertEquals(Metadata.Errors.VISIT_FAR, fieldCode("visitAt") { actions.visit(uid(1), far, "olga") })
        val nowhere = VisitForm(0, Instant.parse("2026-12-12T12:00:00Z"), uid(41))
        assertEquals(Metadata.Errors.POINT_NOT_FOUND, fieldCode("pointId") { actions.visit(uid(1), nowhere, "olga") })
    }

    @Test
    fun `a refusal keeps the reason, drops the visit, Other needs a comment`() {
        val request = request(RequestStatus.WAITING)
        request.visitAt = clock.instant()
        val other = CancelForm(0, CancelReason.OTHER, "  ")
        assertEquals(Metadata.Errors.COMMENT_REQUIRED, fieldCode("comment") { actions.cancel(uid(1), other, "olga") })

        actions.cancel(uid(1), CancelForm(0, CancelReason.TOO_EXPENSIVE, "found cheaper"), "olga")
        assertEquals(RequestStatus.CANCELLED, request.status)
        assertEquals(CancelReason.TOO_EXPENSIVE, request.cancelReason)
        assertNull(request.visitAt)
        verify {
            history.status(
                request, "Olga", RequestEventVia.ADMIN, Metadata.Events.CANCEL_COMMENT, "reason-TOO_EXPENSIVE",
                "found cheaper",
            )
        }
    }

    @Test
    fun `reopen returns a refused request into work without the reason`() {
        val request = request(RequestStatus.CANCELLED)
        request.cancelReason = CancelReason.SPAM
        actions.reopen(uid(1), 0, "olga")
        assertEquals(RequestStatus.IN_PROGRESS, request.status)
        assertNull(request.cancelReason)
        verify { history.status(request, "Olga", RequestEventVia.ADMIN, Metadata.Events.REOPEN) }
        request(RequestStatus.NEW)
        assertEquals(Metadata.Errors.TRANSITION, code { actions.reopen(uid(1), 0, "olga") })
    }

    @Test
    fun `a note of an unknown request is not found`() {
        every { repo.existsById(uid(9)) } returns false
        val e = assertThrows<ApiException> { actions.note(uid(9), "called", "olga") }
        assertEquals(HttpStatus.NOT_FOUND, e.status)
    }

    @Test
    fun `a take, a visit or a refusal is the first response, and only the first one counts`() {
        val taken = request(RequestStatus.NEW)
        actions.take(uid(1), 0, "olga")
        assertEquals(uid(50), taken.takenById)
        assertEquals(clock.instant(), taken.firstResponseAt)
        assertEquals("Olga", taken.firstResponseByName)

        val refused = request(RequestStatus.NEW)
        actions.cancel(uid(1), CancelForm(0, CancelReason.SPAM), "olga")
        assertEquals(uid(50), refused.firstResponseById)
        assertEquals(uid(50), refused.takenById)

        val visited = request(RequestStatus.IN_PROGRESS)
        val earlier = clock.instant().minusSeconds(600)
        visited.firstResponseAt = earlier
        actions.visit(uid(1), VisitForm(0, Instant.parse("2026-12-12T12:00:00Z"), uid(40)), "olga")
        assertEquals(earlier, visited.firstResponseAt)
    }
}

class RequestStatusTest {
    @Test
    fun `transitions follow the table of the design`() {
        val expected = mapOf(
            RequestStatus.NEW to setOf(RequestStatus.IN_PROGRESS, RequestStatus.WAITING, RequestStatus.CANCELLED),
            RequestStatus.IN_PROGRESS to setOf(RequestStatus.WAITING, RequestStatus.CANCELLED),
            RequestStatus.WAITING to setOf(RequestStatus.WAITING, RequestStatus.CANCELLED),
            RequestStatus.CANCELLED to setOf(RequestStatus.IN_PROGRESS),
            RequestStatus.DONE to emptySet(),
        )
        for (status in RequestStatus.entries) assertEquals(expected[status], status.next(), status.name)
        assertEquals(
            listOf(RequestStatus.NEW, RequestStatus.IN_PROGRESS, RequestStatus.WAITING),
            RequestStatus.entries.filter { it.open },
        )
    }
}
