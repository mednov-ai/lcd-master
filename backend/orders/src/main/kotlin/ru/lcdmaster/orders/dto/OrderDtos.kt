package ru.lcdmaster.orders.dto

import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.time.Instant
import java.util.UUID
import ru.lcdmaster.dto.ContactChannel
import ru.lcdmaster.orders.Metadata
import ru.lcdmaster.orders.entity.OrderEventType
import ru.lcdmaster.orders.entity.OrderStatus
import ru.lcdmaster.common.Metadata as CommonMetadata

/** Order accepted at a shop point. Device is a catalog model (modelId) or a name typed by hand (deviceName). */
data class OrderCreate(
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = CommonMetadata.Phone.INPUT_MAX, message = Metadata.Errors.PHONE_INVALID)
    val phone: String,
    @field:Size(max = Metadata.Limits.NAME_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val name: String? = null,
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val pointId: UUID? = null,
    val modelId: UUID? = null,
    @field:Size(max = Metadata.Limits.DEVICE_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val deviceName: String? = null,
    @field:Size(max = Metadata.Limits.ITEMS_MAX, message = CommonMetadata.Validation.TOO_MANY)
    val serviceIds: List<UUID> = emptyList(),
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = Metadata.Limits.PROBLEM_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val problem: String,
    @field:Size(max = Metadata.Limits.IMEI_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val imei: String? = null,
    @field:Size(max = Metadata.Limits.APPEARANCE_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val appearance: String? = null,
    @field:Size(max = Metadata.Limits.KIT_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val kit: String? = null,
    @field:Size(max = Metadata.Limits.COMMENT_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val comment: String? = null,
    val dueAt: Instant? = null,
    /** Request this order is made from: prices promised there are kept, the request gets a link to the order. */
    val requestId: UUID? = null,
    /** The way the customer prefers; without it the order takes the one of its request. */
    val contactChannel: ContactChannel? = null,
)

/** Manual status change. [version] is the order version the employee saw; a newer order gives a conflict. */
data class OrderStatusChange(
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val status: OrderStatus? = null,
    @field:Size(max = Metadata.Limits.COMMENT_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val comment: String? = null,
    val version: Long? = null,
)

/** Version of the order the employee saw; a newer order gives a conflict. */
data class OrderVersion(val version: Long? = null)

/** Master to assign; null removes the master. */
data class MasterChange(val masterId: UUID? = null, val version: Long? = null)

/** Work to add: a catalog service of the order model (serviceId) or a work typed by hand (name). */
data class ItemAdd(
    val serviceId: UUID? = null,
    @field:Size(max = Metadata.Limits.SERVICE_NAME_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val name: String? = null,
    /** Price by hand; for a catalog service null keeps the catalog price. */
    @field:Min(value = Metadata.Limits.PRICE_MIN, message = CommonMetadata.Validation.PRICE_MIN)
    @field:Max(value = Metadata.Limits.PRICE_MAX, message = CommonMetadata.Validation.PRICE_MAX)
    val priceRub: Int? = null,
    val version: Long? = null,
)

/** New price of a work; null means "price not set yet". */
data class ItemPrice(
    @field:Min(value = Metadata.Limits.PRICE_MIN, message = CommonMetadata.Validation.PRICE_MIN)
    @field:Max(value = Metadata.Limits.PRICE_MAX, message = CommonMetadata.Validation.PRICE_MAX)
    val priceRub: Int? = null,
    /** "From" mark of the price; null keeps it as it is. A work without a price never keeps it. */
    val fromPrice: Boolean? = null,
    val version: Long? = null,
)

data class DiagnosisChange(
    @field:Size(max = Metadata.Limits.DIAGNOSIS_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val diagnosis: String? = null,
    val version: Long? = null,
)

/** Issue: [paidRub] defaults to the agreed sum (0 without repair), [warrantyDays] to the setting. */
data class IssueForm(
    @field:Min(value = Metadata.Limits.PRICE_MIN, message = CommonMetadata.Validation.PRICE_MIN)
    @field:Max(value = Metadata.Limits.PRICE_MAX, message = CommonMetadata.Validation.PRICE_MAX)
    val paidRub: Int? = null,
    @field:Min(value = 0, message = Metadata.Errors.WARRANTY_RANGE)
    @field:Max(value = Metadata.Limits.WARRANTY_DAYS_MAX, message = Metadata.Errors.WARRANTY_RANGE)
    val warrantyDays: Int? = null,
    @field:Size(max = Metadata.Limits.COMMENT_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val comment: String? = null,
    val version: Long? = null,
)

data class CommentAdd(
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = Metadata.Limits.COMMENT_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val text: String,
)

/** Row of the order list. */
data class OrderRow(
    val id: UUID,
    val number: String,
    val status: OrderStatus,
    val statusChangedAt: Instant,
    val deviceName: String,
    val customerName: String?,
    val customerPhone: String,
    val pointName: String,
    val masterId: UUID?,
    val masterName: String?,
    val totalRub: Int,
    val dueAt: Instant?,
    val createdAt: Instant,
    val contactChannel: ContactChannel? = null,
    val lastContactAt: Instant? = null,
)

/** Numbers for the quick filters and for every status (specs/repair-orders). */
data class OrderCounts(
    val all: Long,
    val mine: Long,
    val free: Long,
    val overdue: Long,
    val byStatus: Map<OrderStatus, Long>,
)

data class OrderPage(val items: List<OrderRow>, val page: Int, val totalPages: Int, val total: Long)

data class PhoneQuery(
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = CommonMetadata.Phone.INPUT_MAX, message = Metadata.Errors.PHONE_INVALID)
    val phone: String,
)

data class PointView(val id: UUID, val name: String, val address: String, val phone: String?)

data class CustomerView(val id: UUID, val phone: String, val name: String?)

data class OrderBrief(
    val id: UUID,
    val number: String,
    val status: OrderStatus,
    val deviceName: String,
    val pointName: String,
    val createdAt: Instant,
)

/** Answer to "who is this phone": the customer, if known, and the latest orders. */
data class CustomerLookup(val phone: String, val customer: CustomerView?, val orders: List<OrderBrief>)

data class OrderItemView(
    val id: UUID,
    val serviceId: UUID?,
    val serviceName: String,
    val catalogPriceRub: Int?,
    val priceRub: Int?,
    val fromPrice: Boolean,
    val fromCatalog: Boolean,
    val manualPrice: Boolean,
)

data class OrderEventView(
    val type: OrderEventType,
    val statusFrom: OrderStatus?,
    val statusTo: OrderStatus?,
    val staffName: String?,
    val comment: String?,
    val createdAt: Instant,
    /** The way of a contact record. */
    val channel: ContactChannel? = null,
)

data class OrderMaster(val id: UUID, val name: String)

data class OrderView(
    val id: UUID,
    val number: String,
    val trackingCode: String,
    val status: OrderStatus,
    val statusChangedAt: Instant,
    val customer: CustomerView,
    val point: PointView,
    val master: OrderMaster?,
    val modelId: UUID?,
    val deviceName: String,
    val imei: String?,
    val appearance: String?,
    val kit: String?,
    val problem: String,
    val diagnosis: String?,
    val comment: String?,
    val dueAt: Instant?,
    val items: List<OrderItemView>,
    val totalRub: Int,
    /** Some work has a "from" price, so the total is "from" too. */
    val totalFrom: Boolean,
    val preliminaryRub: Int?,
    val agreedRub: Int?,
    val agreedAt: Instant?,
    val agreedByName: String?,
    val issuedAt: Instant?,
    val paidRub: Int?,
    val warrantyDays: Int?,
    val requestId: UUID?,
    val createdAt: Instant,
    val createdByName: String,
    val history: List<OrderEventView>,
    val version: Long,
    /** The way the customer prefers to be contacted. */
    val contactChannel: ContactChannel? = null,
    val lastContactAt: Instant? = null,
)

/** A press of a contact button at the customer of an order. */
data class OrderContactForm(
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val channel: ContactChannel?,
)

/** The way the customer prefers; null clears it. */
data class OrderChannelForm(
    val channel: ContactChannel? = null,
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val version: Long?,
)

/** Groups of "time to remind" about orders: ready and not collected, waiting for approval. */
enum class OrderReminderKind { READY, APPROVAL }

data class OrderReminderGroup(val kind: OrderReminderKind, val items: List<OrderRow>)
