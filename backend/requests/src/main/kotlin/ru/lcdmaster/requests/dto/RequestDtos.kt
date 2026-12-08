package ru.lcdmaster.requests.dto

import jakarta.validation.constraints.AssertTrue
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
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
    val items: List<RequestItemView>,
    val totalRub: Int,
    /** Some price in the total is "from", so the total is "from" too. */
    val totalFrom: Boolean,
    val createdAt: String,
    val statusChangedAt: String,
    val version: Long,
)

data class RequestPage(val items: List<RequestView>, val page: Int, val totalPages: Int, val total: Long, val newCount: Long)

data class StatusChange(
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val status: RequestStatus?,
    val version: Long? = null,
)
