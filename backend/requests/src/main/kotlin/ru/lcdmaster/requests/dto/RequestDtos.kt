package ru.lcdmaster.requests.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import ru.lcdmaster.requests.entity.RequestStatus

data class RequestForm(
    @field:Size(max = 80, message = "validation.too-long") val name: String? = null,
    @field:NotBlank(message = "validation.required") @field:Size(max = 32, message = "request.phone.invalid") val phone: String,
    @field:Size(max = 160, message = "validation.too-long") val modelSlug: String? = null,
    @field:Size(max = 30, message = "validation.too-many") val serviceIds: List<Long> = emptyList(),
    @field:Size(max = 1000, message = "validation.too-long") val comment: String? = null,
    val consent: Boolean = false,
    /** Honeypot field: hidden from people, filled in only by bots. */
    val website: String? = null,
)

data class RequestAccepted(val id: Long?, val message: String)

data class RequestItemView(val serviceName: String, val priceRub: Int?)

data class RequestView(
    val id: Long,
    val status: RequestStatus,
    val name: String?,
    val phone: String,
    val comment: String?,
    val modelName: String?,
    val items: List<RequestItemView>,
    val totalRub: Int,
    val createdAt: String,
    val statusChangedAt: String,
    val version: Long,
)

data class RequestPage(val items: List<RequestView>, val page: Int, val totalPages: Int, val total: Long, val newCount: Long)

data class StatusChange(val status: RequestStatus, val version: Long? = null)
