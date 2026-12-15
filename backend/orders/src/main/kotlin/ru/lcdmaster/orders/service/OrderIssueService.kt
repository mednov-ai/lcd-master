package ru.lcdmaster.orders.service

import java.time.Clock
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.error.conflict
import ru.lcdmaster.orders.Metadata
import ru.lcdmaster.orders.config.OrdersProperties
import ru.lcdmaster.orders.dto.CommentAdd
import ru.lcdmaster.orders.dto.IssueForm
import ru.lcdmaster.orders.dto.OrderView
import ru.lcdmaster.orders.entity.OrderEventType
import ru.lcdmaster.orders.entity.OrderStatus
import ru.lcdmaster.orders.repo.RepairOrderRepository

/**
 * Issue to the customer (specs/repair-orders, "Issue"): a ready order becomes issued with the paid sum
 * and the warranty, a refused one is issued without repair. After that only comments may be added.
 */
@Service
class OrderIssueService(
    private val orders: RepairOrderRepository,
    private val access: OrderAccess,
    private val journal: OrderJournal,
    private val cards: OrderCards,
    private val settings: OrdersProperties,
    private val clock: Clock,
) {
    @Transactional
    fun issue(id: UUID, form: IssueForm, username: String): OrderView {
        val actor = access.actor(username)
        val order = access.editable(id, actor, form.version)
        val from = order.status
        if (from != OrderStatus.READY && from != OrderStatus.REFUSED) conflict(Metadata.Errors.ISSUE_STATUS)
        val now = clock.instant()
        if (from == OrderStatus.READY) {
            order.status = OrderStatus.ISSUED
            order.paidRub = form.paidRub ?: order.agreedRub ?: order.total()
            order.warrantyDays = form.warrantyDays ?: settings.defaultWarrantyDays
        } else {
            order.status = OrderStatus.ISSUED_UNREPAIRED
            order.paidRub = form.paidRub ?: 0
            order.warrantyDays = null
        }
        order.issuedAt = now
        order.statusChangedAt = now
        val event = journal.record(order, OrderEventType.ISSUED, actor, actor.name, now)
        event.statusFrom = from
        event.statusTo = order.status
        event.comment = clean(form.comment)
        cards.announce(order)
        return journal.view(orders.saveAndFlush(order))
    }

    /** A comment may be added to any order the employee sees, issued ones included. */
    @Transactional
    fun comment(id: UUID, form: CommentAdd, username: String): OrderView {
        val actor = access.actor(username)
        val order = access.visible(id, actor)
        val event = journal.record(order, OrderEventType.COMMENT, actor, actor.name, clock.instant())
        event.comment = form.text.trim()
        return journal.view(order)
    }
}
