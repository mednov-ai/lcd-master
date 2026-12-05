package ru.lcdmaster.reviews.service

import java.math.BigDecimal
import org.springframework.data.domain.PageRequest
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.error.notFound
import ru.lcdmaster.common.error.stale
import ru.lcdmaster.reviews.config.ReviewsProperties
import ru.lcdmaster.reviews.dto.AdminReview
import ru.lcdmaster.reviews.dto.AdminReviews
import ru.lcdmaster.reviews.dto.AdminSource
import ru.lcdmaster.reviews.dto.PublicReview
import ru.lcdmaster.reviews.dto.ReviewVisibility
import ru.lcdmaster.reviews.dto.ReviewsView
import ru.lcdmaster.reviews.dto.SourceView
import ru.lcdmaster.reviews.entity.Review
import ru.lcdmaster.reviews.repo.ReviewRepository
import ru.lcdmaster.reviews.repo.ReviewSourceRepository
import ru.lcdmaster.reviews.Metadata
import java.util.UUID

@Service
@Transactional(readOnly = true)
class ReviewsService(
    private val props: ReviewsProperties,
    private val sources: ReviewSourceRepository,
    private val reviews: ReviewRepository,
) {
    fun publicView(): ReviewsView {
        val byOrg = sources.findAllByOrgIdIn(props.organizations).associateBy { it.orgId }
        val list = props.organizations.map { id ->
            val s = byOrg[id]
            SourceView(id, s?.rating, s?.reviewsCount, s?.ratingsCount, props.orgUrl.replace("{id}", id), s?.updatedAt)
        }
        val shown = reviews.findAllByStarsGreaterThanEqualAndHiddenFalseOrderByReviewDateDescIdDesc(
            FIVE, PageRequest.of(0, props.publicLimit),
        ).map { PublicReview(it.id!!, it.orgId, it.author, it.reviewDate, it.text) }
        return ReviewsView(list, shown)
    }

    fun adminView(): AdminReviews {
        val list = sources.findAllByOrgIdIn(props.organizations)
            .sortedBy { props.organizations.indexOf(it.orgId) }
            .map { AdminSource(it.orgId, it.rating, it.reviewsCount, it.ratingsCount, it.updatedAt, it.checkedAt, it.lastError) }
        val page = PageRequest.of(0, Metadata.Reviews.ADMIN_LIMIT)
        val all = reviews.findAllByOrderByReviewDateDescIdDesc(page).map { admin(it) }
        return AdminReviews(list, all)
    }

    @Transactional
    fun setHidden(id: UUID, change: ReviewVisibility): AdminReview {
        val review = reviews.findById(id).orElseGet { notFound(Metadata.Errors.NOT_FOUND) }
        if (review.version != change.version) stale()
        review.hidden = change.hidden!!
        return admin(reviews.saveAndFlush(review))
    }

    private fun admin(r: Review) = AdminReview(
        r.id!!, r.orgId, r.author, r.reviewDate, r.text, r.stars, r.hidden,
        shownOnSite = !r.hidden && r.stars >= FIVE, version = r.version,
    )

    private companion object {
        val FIVE = BigDecimal(Metadata.Reviews.SHOWN_STARS)
    }
}
