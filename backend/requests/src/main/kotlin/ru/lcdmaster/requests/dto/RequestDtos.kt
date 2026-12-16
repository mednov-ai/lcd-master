package ru.lcdmaster.requests.dto

import jakarta.validation.constraints.AssertTrue
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.time.Instant
import ru.lcdmaster.dto.ContactChannel
import ru.lcdmaster.requests.entity.CancelReason
import ru.lcdmaster.requests.entity.RequestEventKind
import ru.lcdmaster.requests.entity.RequestEventVia
import ru.lcdmaster.requests.entity.RequestSource
import ru.lcdmaster.requests.entity.RequestStatus
import ru.lcdmaster.requests.Metadata
import ru.lcdmaster.common.Metadata as CommonMetadata
import java.util.UUID

data class RequestForm(
    @field:Size(max = Metadata.Limits.NAME_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val name: String? = null,
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = Metadata.Limits.PHONE_MAX, message = Metadata.Errors.PHONE_INVALID)
    val phone: String,
    @field:Size(max = Metadata.Limits.MODEL_SLUG_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val modelSlug: String? = null,
    @field:Size(max = Metadata.Limits.SERVICES_MAX, message = CommonMetadata.Validation.TOO_MANY)
    val serviceIds: List<UUID> = emptyList(),
    @field:Size(max = Metadata.Limits.COMMENT_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val comment: String? = null,
    @field:AssertTrue(message = Metadata.Errors.CONSENT_REQUIRED)
    val consent: Boolean = false,
    /** How the visitor wants to be contacted (specs/repair-requests); none chosen is null. */
    val contactChannel: ContactChannel? = null,
    /** Honeypot field: hidden from people, filled in only by bots. */
    val website: String? = null,
)

data class RequestAccepted(val id: UUID?, val message: String)

data class RequestItemView(val serviceId: UUID?, val serviceName: String, val priceRub: Int?, val fromPrice: Boolean)

data class RequestView(
    val id: UUID,
    val status: RequestStatus,
    val name: String?,
    val phone: String,
    val comment: String?,
    val modelId: UUID?,
    val modelName: String?,
    val source: RequestSource,
    val orderId: UUID?,
    /** Employee who took the request into work. */
    val takenByName: String?,
    val visitAt: Instant?,
    val visitPointId: UUID?,
    val visitPointName: String?,
    val cancelReason: CancelReason?,
    val cancelComment: String?,
    val orderNumber: String?,
    val items: List<RequestItemView>,
    val totalRub: Int,
    /** Some price in the total is "from", so the total is "from" too. */
    val totalFrom: Boolean,
    val createdAt: String,
    val statusChangedAt: String,
    val version: Long,
    /** The way the customer prefers. */
    val contactChannel: ContactChannel? = null,
    /** The last press of a contact button and its way. */
    val lastContactAt: Instant? = null,
    val lastContactChannel: ContactChannel? = null,
    /** The first answer to the customer. */
    val firstResponseAt: Instant? = null,
    val firstResponseByName: String? = null,
)

/** [visitsToday] counts requests waiting for a customer today (Moscow). */
data class RequestPage(
    val items: List<RequestView>,
    val page: Int,
    val totalPages: Int,
    val total: Long,
    val newCount: Long,
    val visitsToday: Long,
)

data class VersionForm(
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val version: Long?,
)

data class VisitForm(
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val version: Long?,
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val visitAt: Instant?,
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val pointId: UUID?,
)

data class CancelForm(
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val version: Long?,
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val reason: CancelReason?,
    @field:Size(max = Metadata.Limits.NOTE_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val comment: String? = null,
)

data class NoteForm(
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = Metadata.Limits.NOTE_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val text: String,
)

data class RequestEventView(
    val id: UUID,
    val kind: RequestEventKind,
    val status: RequestStatus?,
    val text: String,
    val authorName: String,
    val via: RequestEventVia,
    val createdAt: Instant,
    /** The way of a contact record. */
    val channel: ContactChannel? = null,
)
