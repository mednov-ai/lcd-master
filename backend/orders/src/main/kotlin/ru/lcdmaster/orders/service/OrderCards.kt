package ru.lcdmaster.orders.service

import org.springframework.context.ApplicationEventPublisher
import org.springframework.stereotype.Component
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.dto.OrderCard
import ru.lcdmaster.dto.OrderStatusChanged
import ru.lcdmaster.orders.Metadata
import ru.lcdmaster.orders.entity.RepairOrder

/**
 * Order cards for customer channels and the "status changed" announcement (design.md of
 * telegram-bots-without-mini-app): the orders module does not know who listens.
 */
@Component
class OrderCards(private val messages: Messages, private val events: ApplicationEventPublisher) {
    /** The sum the tracking page shows: agreed, else preliminary. */
    fun card(order: RepairOrder): OrderCard {
        val agreed = order.agreedRub
        val sum = agreed ?: order.preliminaryRub
        val from = agreed == null && sum != null && order.totalFrom()
        return OrderCard(
            order.trackingCode, order.number, order.deviceName, order.status.name,
            messages.get(Metadata.Status.NAME_PREFIX + order.status.name), sum, from, order.status.closed,
        )
    }

    /** Called inside the transaction that changed the status; listeners act after the commit. */
    fun announce(order: RepairOrder) {
        val point = order.point
        val event = OrderStatusChanged(
            card(order), order.customer.phone, order.total(), order.totalFrom(), point.address, point.phone,
        )
        events.publishEvent(event)
    }
}
