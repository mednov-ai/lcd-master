package ru.lcdmaster.reviews.entity

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.GeneratedValue
import jakarta.persistence.Id
import jakarta.persistence.Table
import jakarta.persistence.Version
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import org.hibernate.annotations.UuidGenerator
import java.util.UUID

/** One Yandex Maps organization (shop point) and its latest rating figures. */
@Entity
@Table(name = "review_source")
class ReviewSource(
    @Id @Column(name = "org_id") var orgId: String,
) {
    @Column(name = "rating", precision = 2, scale = 1) var rating: BigDecimal? = null
    @Column(name = "reviews_count") var reviewsCount: Int? = null
    @Column(name = "ratings_count") var ratingsCount: Int? = null
    @Column(name = "updated_at") var updatedAt: Instant? = null
    @Column(name = "checked_at") var checkedAt: Instant? = null
    @Column(name = "last_error") var lastError: String? = null
    @Version var version: Long = 0
}

/** A review copied from the Yandex Maps widget as is. */
@Entity
@Table(name = "review")
class Review(
    @Column(name = "org_id", nullable = false) var orgId: String,
    @Column(name = "external_key", nullable = false, unique = true) var externalKey: String,
    @Column(name = "author", nullable = false) var author: String,
    @Column(name = "review_date", nullable = false) var reviewDate: LocalDate,
    @Column(name = "text", nullable = false) var text: String,
    @Column(name = "stars", nullable = false, precision = 2, scale = 1) var stars: BigDecimal,
    @Column(name = "fetched_at", nullable = false) var fetchedAt: Instant,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null
    @Column(name = "hidden", nullable = false) var hidden: Boolean = false
    @Version var version: Long = 0
}
