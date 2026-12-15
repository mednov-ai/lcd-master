package ru.lcdmaster.requests.service

import ru.lcdmaster.dto.RequestNotice
import ru.lcdmaster.dto.SnapshotItem
import ru.lcdmaster.requests.entity.RepairRequest

/** The request as staff channels show it (dto RequestNotice); items without a catalog service are skipped. */
internal fun RepairRequest.notice(): RequestNotice {
    val shown = mutableListOf<SnapshotItem>()
    for (item in items) {
        val serviceId = item.serviceId ?: continue
        shown.add(SnapshotItem(serviceId, item.serviceName, item.priceRub, item.fromPrice))
    }
    return RequestNotice(
        id!!, status.name, createdAt, phone, customerName, modelName, comment, shown, takenByName,
        visitAt, visitPointName, cancelReason?.name, orderNumber,
    )
}
