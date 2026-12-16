package ru.lcdmaster.dto

import java.util.UUID
/** Error body returned by the API: message code, resolved text and per-field texts. */
data class ApiError(val code: String, val message: String, val fields: Map<String, String> = emptyMap())

/** Model and selected services with prices at the moment a repair request is sent. */
data class PriceSnapshot(val modelId: UUID, val modelName: String, val items: List<SnapshotItem>)

/** [fromPrice]: the price is the least one, shown as "from". */
data class SnapshotItem(
    val serviceId: UUID,
    val serviceName: String,
    val priceRub: Int?,
    val fromPrice: Boolean = false,
)

/** Request taken into an order: the customer, the model and the services with prices promised in the request. */
data class RequestDraft(
    val id: UUID,
    val phone: String,
    val name: String?,
    val modelId: UUID?,
    val comment: String?,
    val items: List<SnapshotItem>,
    /** The way the customer prefers to be contacted; the order takes it over. */
    val contactChannel: ContactChannel? = null,
)

/** How staff contact a customer (specs/client-contact): a call or a chat in a messenger. */
enum class ContactChannel { PHONE, WHATSAPP, TELEGRAM }
