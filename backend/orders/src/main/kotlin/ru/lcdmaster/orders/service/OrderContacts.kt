package ru.lcdmaster.orders.service

import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.util.UUID
import org.springframework.data.domain.PageRequest
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.dto.ContactChannel
import ru.lcdmaster.orders.Metadata
import ru.lcdmaster.orders.dto.OrderReminderGroup
import ru.lcdmaster.orders.dto.OrderReminderKind
import ru.lcdmaster.orders.dto.OrderRow
import ru.lcdmaster.orders.dto.OrderView
import ru.lcdmaster.orders.entity.OrderEventType
import ru.lcdmaster.orders.entity.OrderStatus
import ru.lcdmaster.orders.repo.RepairOrderRepository

/**
 * Contact with the customer of an order (specs/client-contact) and orders whose customer it is time to remind
 * (specs/response-speed). A contact is a history record, not an edit: the status and the version stay.
 */
@Service
class OrderContacts(
    private val orders: RepairOrderRepository,
    private val access: OrderAccess,
    private val journal: OrderJournal,
    private val clock: Clock,
) {
    @Transactional
    fun contact(id: UUID, channel: ContactChannel, username: String): OrderView {
        val actor = access.actor(username)
        val order = access.visible(id, actor)
        val now = clock.instant()
        val event = journal.record(order, OrderEventType.CONTACT, actor, actor.name, now)
        event.channel = channel
        order.lastContactAt = now
        return journal.view(orders.saveAndFlush(order))
    }

    @Transactional
    fun channel(id: UUID, channel: ContactChannel?, version: Long, username: String): OrderView {
        val order = access.editable(id, access.actor(username), version)
        order.contactChannel = channel
        return journal.view(orders.saveAndFlush(order))
    }

    @Transactional(readOnly = true)
    fun reminders(): List<OrderReminderGroup> {
        val now = clock.instant()
        val ready = silent(OrderStatus.READY, Duration.ofDays(Metadata.Reminders.READY_DAYS), now)
        val approval = silent(OrderStatus.AWAITING_APPROVAL, Duration.ofHours(Metadata.Reminders.APPROVAL_HOURS), now)
        return listOf(
            OrderReminderGroup(OrderReminderKind.READY, ready),
            OrderReminderGroup(OrderReminderKind.APPROVAL, approval),
        )
    }

    private fun silent(status: OrderStatus, term: Duration, now: Instant): List<OrderRow> {
        val page = PageRequest.of(0, Metadata.Reminders.GROUP_MAX)
        val ids = orders.silentIds(status, now.minus(term), page)
        if (ids.isEmpty()) return emptyList()
        val byId = orders.findAllWithDetailsByIdIn(ids).associateBy { it.id }
        return ids.mapNotNull { byId[it]?.row() }
    }
}
