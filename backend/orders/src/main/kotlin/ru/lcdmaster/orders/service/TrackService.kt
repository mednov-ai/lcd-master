package ru.lcdmaster.orders.service

import java.time.Clock
import java.time.Duration
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.error.notFound
import ru.lcdmaster.common.error.tooManyRequests
import ru.lcdmaster.common.util.SlidingWindowLimiter
import ru.lcdmaster.orders.Metadata
import ru.lcdmaster.orders.dto.TrackPoint
import ru.lcdmaster.orders.dto.TrackStep
import ru.lcdmaster.orders.dto.TrackView
import ru.lcdmaster.orders.entity.OrderStatus
import ru.lcdmaster.orders.entity.RepairOrder
import ru.lcdmaster.orders.repo.OrderEventRepository
import ru.lcdmaster.orders.repo.RepairOrderRepository

/** Tracking page by the secret code: one "not found" for every miss, a rate limit per address. */
@Service
class TrackService(
    private val orders: RepairOrderRepository,
    private val events: OrderEventRepository,
    private val clock: Clock,
) {
    private val limiter = SlidingWindowLimiter(
        Metadata.Tracking.PER_WINDOW,
        Duration.ofMinutes(Metadata.Tracking.WINDOW_MINUTES),
        clock,
    )
    private val codeFormat = Regex(Metadata.Tracking.CODE_PATTERN)

    /** [address] keys the rate limit: the client address, or the Telegram user for the mini app. */
    @Transactional(readOnly = true)
    fun track(code: String, address: String): TrackView {
        if (!limiter.tryAcquire(address)) tooManyRequests(Metadata.Errors.TRACK_TOO_MANY)
        if (!codeFormat.matches(code)) notFound(Metadata.Errors.NOT_FOUND)
        val order = orders.findByTrackingCode(code) ?: notFound(Metadata.Errors.NOT_FOUND)
        if (expired(order)) notFound(Metadata.Errors.NOT_FOUND)
        return view(order)
    }

    /** An issued order stays visible for its warranty and a month more. */
    fun expired(order: RepairOrder): Boolean {
        val issuedAt = order.issuedAt ?: return false
        val days = (order.warrantyDays ?: 0) + Metadata.Tracking.DAYS_AFTER_WARRANTY
        return clock.instant().isAfter(issuedAt.plus(Duration.ofDays(days)))
    }

    /** What the customer may see: the same for the tracking page and the mini app. */
    fun view(order: RepairOrder): TrackView {
        val steps = mutableListOf<TrackStep>()
        for (event in events.findAllByOrderIdOrderByCreatedAtAscIdAsc(order.id!!)) {
            val status = event.statusTo ?: continue
            steps.add(TrackStep(status, event.createdAt))
        }
        var pickup: TrackPoint? = null
        if (order.status in WAITS_FOR_CUSTOMER) {
            pickup = TrackPoint(order.point.name, order.point.address, order.point.phone)
        }
        return TrackView(
            order.number, order.createdAt, order.deviceName, order.status, order.statusChangedAt, steps,
            order.preliminaryRub, order.totalFrom(), order.agreedRub, order.dueAt, pickup,
            order.issuedAt, order.warrantyDays,
        )
    }

    private companion object {
        /** The device is ready to be picked up: show where. */
        val WAITS_FOR_CUSTOMER = setOf(OrderStatus.READY, OrderStatus.REFUSED)
    }
}
