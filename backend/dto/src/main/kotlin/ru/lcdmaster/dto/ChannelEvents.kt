package ru.lcdmaster.dto

import java.time.Instant
import java.util.UUID

/**
 * Order as a customer channel (the bot) shows it: the facts of the tracking page, no personal data.
 * [status] is the OrderStatus name, [statusName] its text; [sumRub] is the agreed sum, else the preliminary one.
 */
data class OrderCard(
    val code: String,
    val number: String,
    val deviceName: String,
    val status: String,
    val statusName: String,
    val sumRub: Int?,
    val sumFrom: Boolean,
    val closed: Boolean,
)

/**
 * Published by the orders module after an order got a new status (created, moved, issued).
 * [customerPhone] finds the subscribers and is never logged; [totalRub] is the current total of the works,
 * the sum the customer is asked to approve. The point is where the order waits to be picked up.
 */
data class OrderStatusChanged(
    val card: OrderCard,
    val customerPhone: String,
    val totalRub: Int,
    val totalFrom: Boolean,
    val pointAddress: String,
    val pointPhone: String?,
)

/**
 * A repair request as staff channels show it; [status] is the RequestStatus name, [takenBy] the employee.
 * The outcome of the call: the visit, the refusal reason (CancelReason name) or the order number.
 */
data class RequestNotice(
    val id: UUID,
    val status: String,
    val createdAt: Instant,
    val phone: String,
    val name: String?,
    val modelName: String?,
    val comment: String?,
    val items: List<SnapshotItem>,
    val takenBy: String? = null,
    val visitAt: Instant? = null,
    val visitPointName: String? = null,
    val cancelReason: String? = null,
    val orderNumber: String? = null,
)

/** Published by the requests module after a new request is saved (not for a honeypot hit). */
data class RepairRequestCreated(val request: RequestNotice)

/** Published by the requests module after the status of a request changed. */
data class RepairRequestStatusChanged(val request: RequestNotice)
