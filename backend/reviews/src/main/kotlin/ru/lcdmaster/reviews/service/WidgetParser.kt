package ru.lcdmaster.reviews.service

import java.math.BigDecimal
import java.security.MessageDigest
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.format.DateTimeFormatterBuilder
import java.time.format.DateTimeParseException
import java.time.temporal.ChronoField
import java.util.Locale
import org.jsoup.Jsoup
import org.jsoup.nodes.Element
import ru.lcdmaster.reviews.Metadata

data class ParsedReview(
    val externalKey: String,
    val author: String,
    val date: LocalDate,
    val text: String,
    val stars: BigDecimal,
)

data class ParsedWidget(
    val rating: BigDecimal?,
    val reviewsCount: Int?,
    val ratingsCount: Int?,
    val reviews: List<ParsedReview>,
)

/** The widget page does not look like the reviews widget: captcha, error page or new markup. */
class WidgetFormatException(message: String) : RuntimeException(message)

/**
 * Reads the HTML of the official Yandex Maps reviews widget
 * (yandex.ru/maps-reviews-widget/<org>?comments).
 */
class WidgetParser(private val today: LocalDate) {
    fun parse(orgId: String, html: String): ParsedWidget {
        val doc = Jsoup.parse(html)
        val badge = doc.selectFirst(".mini-badge__stars-count")
            ?: throw WidgetFormatException("no rating block")
        val rating = badge.text().replace(',', '.').trim().toBigDecimalOrNull()
        val counts = NUMBER.findAll(doc.selectFirst(".mini-badge__rating")?.text().orEmpty())
            .map { it.value.toInt() }.toList()
        val comments = doc.select(".badge__comments .comment")
        if (doc.selectFirst(".badge__comments") == null) throw WidgetFormatException("no comments block")
        val reviews = comments.mapNotNull { review(orgId, it) }
        return ParsedWidget(rating, counts.getOrNull(0), counts.getOrNull(1), reviews)
    }

    private fun review(orgId: String, el: Element): ParsedReview? {
        val author = el.selectFirst(".comment__name")?.text()?.trim().orEmpty()
        val text = el.selectFirst(".comment__text")?.wholeText()?.trim().orEmpty()
        if (author.isEmpty() || text.isEmpty()) return null
        val date = date(el.selectFirst(".comment__date")?.text().orEmpty())
        var stars = BigDecimal.ZERO
        for (star in el.select(".stars-list__star")) {
            stars += starValue(star)
        }
        return ParsedReview(key(orgId, author, date, text), author, date, text, stars.setScale(1))
    }

    private fun starValue(star: Element): BigDecimal = when {
        star.hasClass("_empty") -> BigDecimal.ZERO
        star.hasClass("_half") -> HALF
        else -> BigDecimal.ONE
    }

    /** "18 November 2025" or "2 September" (this year; last year if that would be in the future). */
    fun date(raw: String): LocalDate {
        val value = raw.trim().lowercase(RU)
        if (value.isEmpty()) return today
        try {
            return LocalDate.parse(value, WITH_YEAR)
        } catch (_: DateTimeParseException) {
        }
        return try {
            val thisYear = LocalDate.parse(value, withoutYear(today.year))
            if (thisYear.isAfter(today)) thisYear.minusYears(1) else thisYear
        } catch (_: DateTimeParseException) {
            // Relative words like "today" or "yesterday": the fetch day is close enough.
            today
        }
    }

    companion object {
        private val RU = Locale.forLanguageTag("ru")
        private val HALF = BigDecimal("0.5")
        private val NUMBER = Regex("\\d+")
        private val WITH_YEAR: DateTimeFormatter =
            DateTimeFormatterBuilder().parseCaseInsensitive().appendPattern("d MMMM uuuu").toFormatter(RU)

        private fun withoutYear(year: Int): DateTimeFormatter =
            DateTimeFormatterBuilder().parseCaseInsensitive().appendPattern("d MMMM")
                .parseDefaulting(ChronoField.YEAR, year.toLong()).toFormatter(RU)

        fun key(orgId: String, author: String, date: LocalDate, text: String): String {
            val digest = MessageDigest.getInstance("SHA-256")
                .digest("$orgId\n$author\n$date\n${text.trim()}".toByteArray(Charsets.UTF_8))
            return digest.joinToString("") { "%02x".format(it) }.take(Metadata.Widget.KEY_LENGTH)
        }
    }
}
