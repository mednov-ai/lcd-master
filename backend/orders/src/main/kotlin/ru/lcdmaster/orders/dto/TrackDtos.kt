package ru.lcdmaster.orders.dto

import java.time.Instant
import ru.lcdmaster.orders.entity.OrderStatus

/** Point shown on the tracking page when the device waits to be picked up. */
data class TrackPoint(val name: String, val address: String, val phone: String?)

data class TrackStep(val status: OrderStatus, val at: Instant)

/**
 * Public view of an order by its secret code (specs/order-tracking): no customer name, phone or IMEI,
 * no staff names and no internal comments.
 */
data class TrackView(
    val number: String,
    val createdAt: Instant,
    val deviceName: String,
    val status: OrderStatus,
    val statusChangedAt: Instant,
    val history: List<TrackStep>,
    val preliminaryRub: Int?,
    /** The preliminary sum has a "from" price in it. */
    val preliminaryFrom: Boolean,
    val agreedRub: Int?,
    val dueAt: Instant?,
    val pickup: TrackPoint?,
    val issuedAt: Instant?,
    val warrantyDays: Int?,
)

/** Row of "My orders" in the mini app: the code opens the card. */
data class ClientOrderRow(
    val code: String,
    val number: String,
    val deviceName: String,
    val status: OrderStatus,
    val statusChangedAt: Instant,
    val createdAt: Instant,
)
