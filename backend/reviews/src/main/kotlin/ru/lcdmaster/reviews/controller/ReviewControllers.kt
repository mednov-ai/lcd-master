package ru.lcdmaster.reviews.controller

import jakarta.validation.Valid
import org.springframework.http.CacheControl
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PatchMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import java.time.Duration
import ru.lcdmaster.reviews.dto.AdminReview
import ru.lcdmaster.reviews.dto.AdminReviews
import ru.lcdmaster.reviews.dto.ReviewVisibility
import ru.lcdmaster.reviews.dto.ReviewsView
import ru.lcdmaster.reviews.service.ReviewsService
import ru.lcdmaster.reviews.Metadata
import ru.lcdmaster.common.Metadata as CommonMetadata
import java.util.UUID

@RestController
@RequestMapping("/api/v1/reviews")
class PublicReviewsController(private val reviews: ReviewsService) {
    @GetMapping
    fun list(): ResponseEntity<ReviewsView> {
        val cache = CacheControl.maxAge(Duration.ofMinutes(Metadata.Reviews.PUBLIC_CACHE_MINUTES)).cachePublic()
        return ResponseEntity.ok().cacheControl(cache).body(reviews.publicView())
    }
}

@RestController
@RequestMapping("/api/v1/admin/reviews")
@PreAuthorize(CommonMetadata.Access.ADMIN)
class AdminReviewsController(private val reviews: ReviewsService) {
    @GetMapping
    fun list(): AdminReviews = reviews.adminView()

    @PatchMapping("/{id}")
    fun visibility(@PathVariable id: UUID, @Valid @RequestBody change: ReviewVisibility): AdminReview = reviews.setHidden(id, change)
}
