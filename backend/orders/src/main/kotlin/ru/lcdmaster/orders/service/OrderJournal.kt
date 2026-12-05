package ru.lcdmaster.orders.service

import java.time.Instant
import org.springframework.stereotype.Component
import ru.lcdmaster.common.contract.StaffMember
import ru.lcdmaster.orders.dto.OrderView
import ru.lcdmaster.orders.entity.OrderEvent
import ru.lcdmaster.orders.entity.OrderEventType
import ru.lcdmaster.orders.entity.RepairOrder
import ru.lcdmaster.orders.repo.OrderEventRepository

/** Order history: every change is written to order_event with the employee and the time. */
@Component
class OrderJournal(private val events: OrderEventRepository) {
    /** Saves a new history record; the caller fills status and comment within the same transaction. */
    fun record(order: RepairOrder, type: OrderEventType, actor: StaffMember?, actorName: String, at: Instant) =
        events.save(OrderEvent(order.id!!, type, actor?.id, actorName, at))

    fun view(order: RepairOrder): OrderView = order.view(events.findAllByOrderIdOrderByCreatedAtAscIdAsc(order.id!!))
}
