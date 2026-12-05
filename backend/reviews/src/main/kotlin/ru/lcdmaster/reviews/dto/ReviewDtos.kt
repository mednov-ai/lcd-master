package ru.lcdmaster.reviews.dto

import jakarta.validation.constraints.NotNull
import ru.lcdmaster.common.Metadata as CommonMetadata
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

data class SourceView(
    val orgId: String,
    val rating: BigDecimal?,
    val reviewsCount: Int?,
    val ratingsCount: Int?,
    /** All reviews of this point on Yandex Maps. */
    val url: String,
    val updatedAt: Instant?,
)

data class PublicReview(
    val id: UUID,
    val orgId: String,
    val author: String,
    val date: LocalDate,
    val text: String,
)

/** Five-star reviews only, newest first. */
data class ReviewsView(val sources: List<SourceView>, val reviews: List<PublicReview>)

data class AdminReview(
    val id: UUID,
    val orgId: String,
    val author: String,
    val date: LocalDate,
    val text: String,
    val stars: BigDecimal,
    val hidden: Boolean,
    val shownOnSite: Boolean,
    val version: Long,
)

data class AdminSource(
    val orgId: String,
    val rating: BigDecimal?,
    val reviewsCount: Int?,
    val ratingsCount: Int?,
    val updatedAt: Instant?,
    val checkedAt: Instant?,
    val lastError: String?,
)

data class AdminReviews(val sources: List<AdminSource>, val reviews: List<AdminReview>)

data class ReviewVisibility(
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val hidden: Boolean?,
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val version: Long?,
)
