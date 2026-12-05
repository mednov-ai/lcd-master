package ru.lcdmaster.dto

/** Error body returned by the API: message code, resolved text and per-field texts. */
data class ApiError(val code: String, val message: String, val fields: Map<String, String> = emptyMap())

/** Model and selected services with prices at the moment a repair request is sent. */
data class PriceSnapshot(val modelId: Long, val modelName: String, val items: List<SnapshotItem>)

data class SnapshotItem(val serviceId: Long, val serviceName: String, val priceRub: Int?)
