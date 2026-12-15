package ru.lcdmaster.orders.service

import org.springframework.data.domain.PageRequest
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.contract.CustomerOrders
import ru.lcdmaster.dto.OrderCard
import ru.lcdmaster.orders.Metadata
import ru.lcdmaster.orders.entity.RepairOrder
import ru.lcdmaster.orders.repo.RepairOrderRepository

/**
 * Orders of a bot customer (specs/telegram-bot): by the phone Telegram confirmed and by the codes he opened.
 * Cards show no more than the tracking page; an expired order is not shown.
 */
@Service
class ClientOrderService(
    private val orders: RepairOrderRepository,
    private val track: TrackService,
    private val cards: OrderCards,
) : CustomerOrders {
    private val codeFormat = Regex(Metadata.Tracking.CODE_PATTERN)

    @Transactional(readOnly = true)
    override fun byCode(code: String): OrderCard? {
        if (!codeFormat.matches(code)) return null
        val order = orders.findByTrackingCode(code) ?: return null
        if (track.expired(order)) return null
        return cards.card(order)
    }

    /** Unfinished first, then the newest. */
    @Transactional(readOnly = true)
    override fun forCustomer(phone: String?, codes: List<String>): List<OrderCard> {
        val found = LinkedHashMap<String, RepairOrder>()
        if (phone != null) {
            val latest = PageRequest.of(0, Metadata.Tracking.CLIENT_ORDERS_MAX)
            for (order in orders.findAllByCustomerPhoneOrderByCreatedAtDesc(phone, latest)) {
                found[order.trackingCode] = order
            }
        }
        if (codes.isNotEmpty()) {
            for (order in orders.findAllByTrackingCodeIn(codes)) found[order.trackingCode] = order
        }
        val visible = found.values.filter { !track.expired(it) }
        val sorted = visible.sortedWith(compareBy<RepairOrder> { it.status.closed }.thenByDescending { it.createdAt })
        return sorted.take(Metadata.Tracking.CLIENT_ORDERS_MAX).map { cards.card(it) }
    }
}
