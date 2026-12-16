package ru.lcdmaster.requests

import io.mockk.mockk
import java.time.Clock
import java.time.Instant
import java.time.ZoneOffset
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import ru.lcdmaster.dto.ContactChannel
import ru.lcdmaster.requests.dto.SpeedPeriod
import ru.lcdmaster.requests.entity.RequestSource
import ru.lcdmaster.requests.repo.ResponseRow
import ru.lcdmaster.requests.service.ResponseSpeedReport

class ResponseSpeedReportTest {
    private val start = Instant.parse("2026-12-10T10:00:00Z")
    private val report = ResponseSpeedReport(mockk(), Clock.fixed(start, ZoneOffset.UTC))

    private fun row(n: Int, minutes: Long?, by: Int?, source: RequestSource = RequestSource.SITE) = ResponseRow(
        uid(n), start, source, "Model $n", minutes?.let { start.plusSeconds(it * 60) },
        by?.let { uid(it) }, by?.let { "Staff $it" }, if (minutes == null) null else ContactChannel.PHONE,
    )

    private fun build(rows: List<ResponseRow>) = report.build(SpeedPeriod.WEEK, start, start, rows)

    @Test
    fun `the median of an odd number is the middle one, the share counts the norm of 5 minutes`() {
        val view = build(listOf(row(1, 2, 50), row(2, 4, 50), row(3, 22, 51), row(4, null, null)))
        assertEquals(4, view.total)
        assertEquals(3, view.answered)
        assertEquals(1, view.unanswered)
        assertEquals(240L, view.medianSeconds)
        assertEquals(2.0 / 3, view.inNormShare!!, 1e-9)
        assertEquals(listOf(uid(3)), view.slow.map { it.id })
        assertEquals(1320L, view.slow.single().waitedSeconds)
    }

    @Test
    fun `the median of an even number is the mean of the middle two`() {
        val view = build(listOf(row(1, 2, 50), row(2, 4, 50), row(3, 6, 50), row(4, 10, 50)))
        assertEquals(300L, view.medianSeconds)
    }

    @Test
    fun `employees are counted by account, manual requests count but have no wait`() {
        val view = build(
            listOf(row(1, 2, 50), row(2, 6, 50), row(3, 0, 50, RequestSource.CALL), row(4, 22, 51)),
        )
        val olga = view.staff.first()
        assertEquals(uid(50), olga.id)
        assertEquals(3, olga.requests)
        assertEquals(240L, olga.medianSeconds)
        assertEquals(1, view.staff[1].requests)
        assertEquals(360L, view.medianSeconds)
    }

    @Test
    fun `an empty period has no median and no share`() {
        val view = build(emptyList())
        assertEquals(0, view.total)
        assertNull(view.medianSeconds)
        assertNull(view.inNormShare)
    }
}
