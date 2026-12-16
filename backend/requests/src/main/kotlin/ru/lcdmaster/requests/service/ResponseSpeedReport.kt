package ru.lcdmaster.requests.service

import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.time.ZoneId
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.requests.Metadata
import ru.lcdmaster.requests.dto.ResponseSpeedView
import ru.lcdmaster.requests.dto.SlowRequest
import ru.lcdmaster.requests.dto.SpeedPeriod
import ru.lcdmaster.requests.dto.StaffSpeed
import ru.lcdmaster.requests.repo.RepairRequestRepository
import ru.lcdmaster.requests.repo.ResponseRow

/**
 * The response speed report (specs/response-speed) over requests created in a period: the day is today in Moscow,
 * the week and the month are the last 7 and 30 days. The median is counted here: JPQL has no median.
 */
@Service
class ResponseSpeedReport(private val requests: RepairRequestRepository, private val clock: Clock) {
    @Transactional(readOnly = true)
    fun report(period: SpeedPeriod): ResponseSpeedView {
        val to = clock.instant()
        val from = start(period, to)
        return build(period, from, to, requests.responses(from, to))
    }

    fun build(period: SpeedPeriod, from: Instant, to: Instant, rows: List<ResponseRow>): ResponseSpeedView {
        val norm = Duration.ofMinutes(Metadata.Response.NORM_MINUTES).seconds
        val waits = mutableListOf<Long>()
        val slow = mutableListOf<SlowRequest>()
        var answered = 0
        for (row in rows) {
            if (row.firstResponseAt != null) answered++
            val waited = waited(row) ?: continue
            waits.add(waited)
            if (waited > norm) slow.add(slow(row, waited))
        }
        val inNorm = waits.count { it <= norm }
        val share = if (waits.isEmpty()) null else inNorm.toDouble() / waits.size
        slow.sortByDescending { it.waitedSeconds }
        return ResponseSpeedView(
            period, from, to, Metadata.Response.NORM_MINUTES, rows.size, answered, rows.size - answered,
            median(waits), share, staff(rows), slow.take(Metadata.Response.SLOW_MAX),
        )
    }

    /** Requests every employee answered first, the busiest first; manual ones count but have no wait. */
    private fun staff(rows: List<ResponseRow>): List<StaffSpeed> {
        val groups = LinkedHashMap<String, MutableList<ResponseRow>>()
        for (row in rows) {
            if (row.firstResponseAt == null) continue
            val key = row.firstResponseById?.toString() ?: row.firstResponseByName.orEmpty()
            groups.getOrPut(key) { mutableListOf() }.add(row)
        }
        val result = mutableListOf<StaffSpeed>()
        for (group in groups.values) {
            val first = group.first()
            val waits = group.mapNotNull { waited(it) }
            val name = first.firstResponseByName.orEmpty()
            result.add(StaffSpeed(first.firstResponseById, name, group.size, median(waits)))
        }
        result.sortByDescending { it.requests }
        return result
    }

    /** Seconds the customer waited; none for an unanswered request or one an employee made himself. */
    private fun waited(row: ResponseRow): Long? {
        val answeredAt = row.firstResponseAt ?: return null
        if (row.source.manual) return null
        return Duration.between(row.createdAt, answeredAt).seconds.coerceAtLeast(0)
    }

    private fun slow(row: ResponseRow, waited: Long) = SlowRequest(
        row.id, row.modelName, row.createdAt, waited, row.firstResponseByName, row.firstResponseChannel,
    )

    private fun start(period: SpeedPeriod, now: Instant): Instant {
        if (period != SpeedPeriod.DAY) return now.minus(Duration.ofDays(period.days))
        val zone = ZoneId.of(Metadata.Time.ZONE)
        return now.atZone(zone).toLocalDate().atStartOfDay(zone).toInstant()
    }

    private fun median(values: List<Long>): Long? {
        if (values.isEmpty()) return null
        val sorted = values.sorted()
        val middle = sorted.size / 2
        if (sorted.size % 2 == 1) return sorted[middle]
        return (sorted[middle - 1] + sorted[middle]) / 2
    }
}
