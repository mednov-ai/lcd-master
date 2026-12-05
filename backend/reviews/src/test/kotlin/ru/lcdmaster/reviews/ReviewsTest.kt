package ru.lcdmaster.reviews

import com.ninjasquad.springmockk.MockkBean
import io.mockk.every
import io.mockk.mockk
import io.mockk.slot
import io.mockk.verify
import java.math.BigDecimal
import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import java.util.Optional
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Nested
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest
import org.springframework.context.annotation.Import
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.transaction.TransactionStatus
import org.springframework.transaction.support.TransactionCallback
import org.springframework.transaction.support.TransactionTemplate
import ru.lcdmaster.common.error.ApiException
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.reviews.config.ReviewsProperties
import ru.lcdmaster.reviews.controller.PublicReviewsController
import ru.lcdmaster.reviews.dto.PublicReview
import ru.lcdmaster.reviews.dto.ReviewVisibility
import ru.lcdmaster.reviews.dto.ReviewsView
import ru.lcdmaster.reviews.dto.SourceView
import ru.lcdmaster.reviews.entity.Review
import ru.lcdmaster.reviews.entity.ReviewSource
import ru.lcdmaster.reviews.repo.ReviewRepository
import ru.lcdmaster.reviews.repo.ReviewSourceRepository
import ru.lcdmaster.reviews.service.ReviewsService
import ru.lcdmaster.reviews.service.ReviewsUpdater
import ru.lcdmaster.reviews.service.WidgetFormatException
import ru.lcdmaster.reviews.service.WidgetParser
import ru.lcdmaster.common.Metadata

private fun fixture(name: String) =
    ReviewsTest::class.java.getResource("/widget/$name")!!.readText(Charsets.UTF_8)

class ReviewsTest {
    private val today = LocalDate.of(2026, 12, 4)

    @Nested
    inner class Parser {
        private val parsed = WidgetParser(today).parse("1", fixture("widget.html"))

        @Test
        fun `rating and counts are read`() {
            assertEquals(BigDecimal("4.9"), parsed.rating)
            assertEquals(349, parsed.reviewsCount)
            assertEquals(389, parsed.ratingsCount)
        }

        @Test
        fun `stars count full and half stars`() {
            assertEquals(listOf("5.0", "4.0", "4.5", "5.0"), parsed.reviews.map { it.stars.toPlainString() })
        }

        @Test
        fun `review without author is skipped and text keeps line breaks`() {
            assertEquals(4, parsed.reviews.size)
            assertTrue(parsed.reviews[0].text.contains("\n"))
        }

        @Test
        fun `dates with and without year`() {
            assertEquals(
                listOf(LocalDate.of(2026, 9, 2), LocalDate.of(2025, 11, 18), LocalDate.of(2025, 8, 29), LocalDate.of(2025, 12, 25)),
                parsed.reviews.map { it.date },
            )
        }

        @Test
        fun `unknown date word falls back to fetch day`() {
            assertEquals(today, WidgetParser(today).date("yesterday"))
        }

        @Test
        fun `captcha page is a format error`() {
            assertThrows<WidgetFormatException> { WidgetParser(today).parse("1", fixture("captcha.html")) }
        }

        @Test
        fun `key does not depend on year notation`() {
            val again = WidgetParser(today).parse("1", fixture("widget.html"))
            assertEquals(parsed.reviews.map { it.externalKey }, again.reviews.map { it.externalKey })
            assertEquals(4, parsed.reviews.map { it.externalKey }.toSet().size)
        }
    }

    @Nested
    inner class Updater {
        private val props = ReviewsProperties(organizations = listOf("111", "222"))
        private val sources = mockk<ReviewSourceRepository>(relaxed = true)
        private val reviews = mockk<ReviewRepository>(relaxed = true)
        private val tx = mockk<TransactionTemplate>()
        private val clock = Clock.fixed(Instant.parse("2026-12-04T01:17:00Z"), ZoneOffset.UTC)
        private val source111 = ReviewSource("111")
        private val source222 = ReviewSource("222")

        init {
            every { tx.execute(any<TransactionCallback<Any>>()) } answers { firstArg<TransactionCallback<Any>>().doInTransaction(mockk()) }
            every { tx.executeWithoutResult(any()) } answers { firstArg<java.util.function.Consumer<TransactionStatus>>().accept(mockk<TransactionStatus>()) }
            every { sources.findById("111") } returns Optional.of(source111)
            every { sources.findById("222") } returns Optional.of(source222)
            every { reviews.saveAll(any<List<Review>>()) } answers { firstArg() }
        }

        @Test
        fun `new reviews are added, known ones are kept as they are`() {
            val known = WidgetParser(LocalDate.of(2026, 12, 4)).parse("111", fixture("widget.html")).reviews[0]
            every { reviews.findAllByExternalKeyIn(any()) } returns
                listOf(Review("111", known.externalKey, known.author, known.date, known.text, known.stars, clock.instant()).apply { hidden = true })
            val saved = slot<List<Review>>()
            every { reviews.saveAll(capture(saved)) } answers { saved.captured }

            val result = ReviewsUpdater(props, { fixture("widget.html") }, sources, reviews, tx, clock).update("111")

            assertEquals(3, result.added)
            assertNull(result.error)
            assertTrue(saved.captured.none { it.externalKey == known.externalKey })
            assertEquals(BigDecimal("4.9"), source111.rating)
            assertEquals(clock.instant(), source111.updatedAt)
        }

        @Test
        fun `failed fetch keeps old data and records the error`() {
            source222.rating = BigDecimal("5.0")
            val updater = ReviewsUpdater(props, { id -> if (id == "222") fixture("captcha.html") else fixture("widget.html") }, sources, reviews, tx, clock)

            val results = updater.updateAll()

            assertNull(results[0].error)
            assertNotNull(results[1].error)
            assertEquals(BigDecimal("5.0"), source222.rating)
            assertNotNull(source222.lastError)
            assertEquals(clock.instant(), source222.checkedAt)
        }

        @Test
        fun `network error is caught`() {
            val result = ReviewsUpdater(props, { error("timeout") }, sources, reviews, tx, clock).update("111")
            assertEquals("timeout", result.error)
            verify(exactly = 0) { reviews.saveAll(any<List<Review>>()) }
        }

        @Test
        fun `stale when an organization was never checked or checked long ago`() {
            val updater = ReviewsUpdater(props, { "" }, sources, reviews, tx, clock)
            every { sources.findAllByOrgIdIn(any()) } returns listOf(source111.apply { checkedAt = clock.instant() })
            assertTrue(updater.isStale())
            every { sources.findAllByOrgIdIn(any()) } returns
                listOf(source111, source222.apply { checkedAt = clock.instant().minusSeconds(3600) })
            assertFalse(updater.isStale())
            source222.checkedAt = clock.instant().minusSeconds(25 * 3600)
            assertTrue(updater.isStale())
        }
    }

    @Nested
    inner class Service {
        private val props = ReviewsProperties(organizations = listOf("111", "222"))
        private val sources = mockk<ReviewSourceRepository>()
        private val reviews = mockk<ReviewRepository>(relaxed = true)
        private val service = ReviewsService(props, sources, reviews)

        private fun review(id: Long, stars: String) =
            Review("111", "k$id", "A$id", LocalDate.of(2026, 1, id.toInt()), "t", BigDecimal(stars), Instant.EPOCH)
                .apply { this.id = uid(id.toInt()) }

        @Test
        fun `public view asks for five stars and keeps configured order of points`() {
            every { sources.findAllByOrgIdIn(any()) } returns listOf(ReviewSource("222").apply { rating = BigDecimal("5.0") })
            every { reviews.findAllByStarsGreaterThanEqualAndHiddenFalseOrderByReviewDateDescIdDesc(BigDecimal("5.0"), any()) } returns
                listOf(review(2, "5.0"))

            val view = service.publicView()

            assertEquals(listOf("111", "222"), view.sources.map { it.orgId })
            assertNull(view.sources[0].rating)
            assertTrue(view.sources[1].url.contains("222"))
            assertEquals(listOf(uid(2)), view.reviews.map { it.id })
        }

        @Test
        fun `hiding checks version`() {
            every { reviews.findById(uid(1)) } returns Optional.of(review(1, "5.0").apply { version = 3 })
            val e = assertThrows<ApiException> { service.setHidden(uid(1), ReviewVisibility(true, 2)) }
            assertEquals(Metadata.Errors.STALE, e.code)
        }

        @Test
        fun `hidden review is not shown on site`() {
            val r = review(1, "5.0").apply { version = 3 }
            every { reviews.findById(uid(1)) } returns Optional.of(r)
            every { reviews.saveAndFlush(r) } returns r
            val view = service.setHidden(uid(1), ReviewVisibility(true, 3))
            assertTrue(view.hidden)
            assertFalse(view.shownOnSite)
        }

        @Test
        fun `unknown review is not found`() {
            every { reviews.findById(uid(9)) } returns Optional.empty()
            val e = assertThrows<ApiException> { service.setHidden(uid(9), ReviewVisibility(true, 0)) }
            assertEquals("review.not-found", e.code)
        }
    }
}

@SpringBootApplication(scanBasePackages = ["ru.lcdmaster"])
class ReviewsTestApp

@Import(Messages::class)
@WebMvcTest(PublicReviewsController::class)
@AutoConfigureMockMvc(addFilters = false)
class PublicReviewsControllerTest(@Autowired val mvc: MockMvc) {
    @MockkBean lateinit var reviews: ReviewsService

    @Test
    fun `reviews are public and cached for a while`() {
        every { reviews.publicView() } returns ReviewsView(
            listOf(SourceView("111", BigDecimal("5.0"), 349, 389, "https://example.test/111", null)),
            listOf(PublicReview(uid(1), "111", "A", LocalDate.of(2026, 9, 2), "Text")),
        )
        mvc.get("/api/v1/reviews").andExpect {
            status { isOk() }
            header { string("Cache-Control", "max-age=600, public") }
            jsonPath("$.sources[0].reviewsCount") { value(349) }
            jsonPath("$.reviews[0].date") { value("2026-09-02") }
        }
    }
}
