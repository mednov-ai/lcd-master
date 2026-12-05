package ru.lcdmaster.orders.service

import org.springframework.data.domain.PageRequest
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.contract.TelegramCustomers
import ru.lcdmaster.orders.Metadata
import ru.lcdmaster.orders.dto.ClientOrderRow
import ru.lcdmaster.orders.dto.TrackView
import ru.lcdmaster.orders.entity.RepairOrder
import ru.lcdmaster.orders.repo.RepairOrderRepository

/**
 * Orders of a mini-app customer (specs/telegram-mini-app): by the phone Telegram confirmed and by the codes
 * he opened. Cards show exactly what the tracking page shows.
 */
@Service
class ClientOrderService(
    private val orders: RepairOrderRepository,
    private val track: TrackService,
    private val customers: TelegramCustomers,
) {
    /** Unfinished first, then the newest. */
    @Transactional(readOnly = true)
    fun list(userId: Long): List<ClientOrderRow> {
        val found = LinkedHashMap<String, RepairOrder>()
        val phone = customers.verifiedPhone(userId)
        if (phone != null) {
            val latest = PageRequest.of(0, Metadata.Tracking.CLIENT_ORDERS_MAX)
            for (order in orders.findAllByCustomerPhoneOrderByCreatedAtDesc(phone, latest)) {
                found[order.trackingCode] = order
            }
        }
        val codes = customers.openedCodes(userId)
        if (codes.isNotEmpty()) {
            for (order in orders.findAllByTrackingCodeIn(codes)) found[order.trackingCode] = order
        }
        val visible = found.values.filter { !track.expired(it) }
        val sorted = visible.sortedWith(compareBy<RepairOrder> { it.status.closed }.thenByDescending { it.createdAt })
        return sorted.take(Metadata.Tracking.CLIENT_ORDERS_MAX).map { row(it) }
    }

    /** Card by code; a found order stays in the user's list (the QR code of a receipt). */
    @Transactional
    fun open(userId: Long, code: String): TrackView {
        val view = track.track(code, Metadata.Tracking.CLIENT_KEY_PREFIX + userId)
        customers.rememberCode(userId, code)
        return view
    }

    private fun row(order: RepairOrder) = ClientOrderRow(
        order.trackingCode, order.number, order.deviceName, order.status, order.statusChangedAt, order.createdAt,
    )
}
