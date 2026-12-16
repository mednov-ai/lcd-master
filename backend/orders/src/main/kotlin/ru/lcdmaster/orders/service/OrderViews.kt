package ru.lcdmaster.orders.service

import ru.lcdmaster.orders.dto.CustomerView
import ru.lcdmaster.orders.dto.OrderBrief
import ru.lcdmaster.orders.dto.OrderEventView
import ru.lcdmaster.orders.dto.OrderItemView
import ru.lcdmaster.orders.dto.OrderMaster
import ru.lcdmaster.orders.dto.OrderRow
import ru.lcdmaster.orders.dto.OrderView
import ru.lcdmaster.orders.dto.PointView
import ru.lcdmaster.orders.entity.Customer
import ru.lcdmaster.orders.entity.OrderEvent
import ru.lcdmaster.orders.entity.RepairOrder
import ru.lcdmaster.orders.entity.RepairOrderItem
import ru.lcdmaster.orders.entity.ShopPoint

/** Trimmed text, or null for an empty one. */
internal fun clean(value: String?): String? {
    val trimmed = value?.trim()
    if (trimmed.isNullOrEmpty()) return null
    return trimmed
}

/** Sum of the order works; a work without a price adds nothing. */
internal fun RepairOrder.total(): Int = items.sumOf { it.priceRub ?: 0 }

/** The total is "from" when some work is priced "from". */
internal fun RepairOrder.totalFrom(): Boolean = items.any { it.fromPrice && it.priceRub != null }

internal fun ShopPoint.view() = PointView(id!!, name, address, phone)

internal fun Customer.view() = CustomerView(id!!, phone, name)

internal fun RepairOrder.brief() = OrderBrief(id!!, number, status, deviceName, point.name, createdAt)

internal fun RepairOrder.row() = OrderRow(
    id!!, number, status, statusChangedAt, deviceName, customer.name, customer.phone, point.name,
    masterId, masterName, total(), dueAt, createdAt, contactChannel, lastContactAt,
)

internal fun RepairOrderItem.view() =
    OrderItemView(id!!, serviceId, serviceName, catalogPriceRub, priceRub, fromPrice, fromCatalog, manualPrice)

internal fun OrderEvent.view() = OrderEventView(type, statusFrom, statusTo, staffName, comment, createdAt, channel)

internal fun RepairOrder.view(history: List<OrderEvent>): OrderView {
    val masterId = masterId
    val master = if (masterId == null) null else OrderMaster(masterId, masterName ?: "")
    return OrderView(
        id = id!!,
        number = number,
        trackingCode = trackingCode,
        status = status,
        statusChangedAt = statusChangedAt,
        customer = customer.view(),
        point = point.view(),
        master = master,
        modelId = modelId,
        deviceName = deviceName,
        imei = imei,
        appearance = appearance,
        kit = kit,
        problem = problem,
        diagnosis = diagnosis,
        comment = comment,
        dueAt = dueAt,
        items = items.map { it.view() },
        totalRub = total(),
        totalFrom = totalFrom(),
        preliminaryRub = preliminaryRub,
        agreedRub = agreedRub,
        agreedAt = agreedAt,
        agreedByName = agreedByName,
        issuedAt = issuedAt,
        paidRub = paidRub,
        warrantyDays = warrantyDays,
        requestId = requestId,
        createdAt = createdAt,
        createdByName = createdByName,
        history = history.map { it.view() },
        version = version,
        contactChannel = contactChannel,
        lastContactAt = lastContactAt,
    )
}
