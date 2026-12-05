package ru.lcdmaster.reviews.repo

import java.math.BigDecimal
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import ru.lcdmaster.reviews.entity.Review
import ru.lcdmaster.reviews.entity.ReviewSource
import java.util.UUID

interface ReviewSourceRepository : JpaRepository<ReviewSource, String> {
    fun findAllByOrgIdIn(orgIds: Collection<String>): List<ReviewSource>
}

interface ReviewRepository : JpaRepository<Review, UUID> {
    fun findAllByExternalKeyIn(keys: Collection<String>): List<Review>

    fun findAllByStarsGreaterThanEqualAndHiddenFalseOrderByReviewDateDescIdDesc(stars: BigDecimal, page: Pageable): List<Review>

    fun findAllByOrderByReviewDateDescIdDesc(page: Pageable): List<Review>
}
