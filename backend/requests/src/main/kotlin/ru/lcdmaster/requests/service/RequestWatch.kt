package ru.lcdmaster.requests.service

import java.time.Clock
import java.time.Duration
import org.springframework.data.domain.PageRequest
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.requests.Metadata
import ru.lcdmaster.requests.dto.RequestCounts
import ru.lcdmaster.requests.dto.RequestReminderGroup
import ru.lcdmaster.requests.dto.RequestReminderKind
import ru.lcdmaster.requests.dto.WaitingView
import ru.lcdmaster.requests.entity.CancelReason
import ru.lcdmaster.requests.entity.RequestStatus
import ru.lcdmaster.requests.repo.RepairRequestRepository

/**
 * What staff should not miss (specs/response-speed): new requests nobody has answered, and customers it is
 * time to remind about themselves. A contact button press takes a row off the list until the customer is
 * silent for the whole term again.
 */
@Service
class RequestWatch(
    private val requests: RepairRequestRepository,
    private val views: RequestService,
    private val clock: Clock,
) {
    @Transactional(readOnly = true)
    fun waiting(): WaitingView {
        val count = requests.countByStatus(RequestStatus.NEW)
        val oldest = requests.findFirstByStatusOrderByCreatedAtAsc(RequestStatus.NEW)
        return WaitingView(count, oldest?.createdAt, Metadata.Response.NORM_MINUTES, clock.instant())
    }

    @Transactional(readOnly = true)
    fun counts(): RequestCounts {
        val byStatus = LinkedHashMap<RequestStatus, Long>()
        for (status in RequestStatus.entries) byStatus[status] = requests.countByStatus(status)
        return RequestCounts(byStatus)
    }

    @Transactional(readOnly = true)
    fun reminders(): List<RequestReminderGroup> {
        val now = clock.instant()
        val page = PageRequest.of(0, Metadata.Reminders.GROUP_MAX)
        val noShowBefore = now.minus(Duration.ofMinutes(Metadata.Reminders.NO_SHOW_AFTER_MINUTES))
        val silentBefore = now.minus(Duration.ofHours(Metadata.Reminders.SILENT_HOURS))
        val expensiveSince = now.minus(Duration.ofDays(Metadata.Reminders.EXPENSIVE_DAYS))
        val noShows = requests.noShows(RequestStatus.WAITING, noShowBefore, page)
        val silent = requests.silent(RequestStatus.IN_PROGRESS, silentBefore, page)
        val expensive = requests.refusedFor(RequestStatus.CANCELLED, CancelReason.TOO_EXPENSIVE, expensiveSince, page)
        return listOf(
            RequestReminderGroup(RequestReminderKind.NO_SHOW, views.views(noShows)),
            RequestReminderGroup(RequestReminderKind.SILENT, views.views(silent)),
            RequestReminderGroup(RequestReminderKind.EXPENSIVE, views.views(expensive)),
        )
    }
}
