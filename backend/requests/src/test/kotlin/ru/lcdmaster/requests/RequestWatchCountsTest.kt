package ru.lcdmaster.requests

import io.mockk.every
import io.mockk.mockk
import java.time.Clock
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import ru.lcdmaster.requests.entity.RequestStatus
import ru.lcdmaster.requests.repo.RepairRequestRepository
import ru.lcdmaster.requests.service.RequestWatch

class RequestWatchCountsTest {
    private val requests = mockk<RepairRequestRepository>()
    private val watch = RequestWatch(requests, mockk(), Clock.systemUTC())

    @Test
    fun `every status has a number, a status without requests has 0`() {
        every { requests.countByStatus(any()) } returns 0
        every { requests.countByStatus(RequestStatus.NEW) } returns 3
        every { requests.countByStatus(RequestStatus.WAITING) } returns 2
        val counts = watch.counts().byStatus
        assertEquals(RequestStatus.entries.toList(), counts.keys.toList())
        assertEquals(3L, counts[RequestStatus.NEW])
        assertEquals(2L, counts[RequestStatus.WAITING])
        assertEquals(0L, counts[RequestStatus.CANCELLED])
    }
}
