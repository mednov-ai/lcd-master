package ru.lcdmaster.reviews.service

import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import org.slf4j.LoggerFactory
import org.springframework.boot.context.event.ApplicationReadyEvent
import org.springframework.context.event.EventListener
import org.springframework.scheduling.TaskScheduler
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import org.springframework.stereotype.Service
import org.springframework.transaction.support.TransactionTemplate
import ru.lcdmaster.reviews.config.ReviewsProperties
import ru.lcdmaster.reviews.entity.Review
import ru.lcdmaster.reviews.entity.ReviewSource
import ru.lcdmaster.reviews.repo.ReviewRepository
import ru.lcdmaster.reviews.repo.ReviewSourceRepository
import ru.lcdmaster.reviews.Metadata

/** Loads the widget HTML of one organization. */
fun interface WidgetClient {
    fun fetch(orgId: String): String
}

@Component
class HttpWidgetClient(private val props: ReviewsProperties) : WidgetClient {
    private val http = HttpClient.newBuilder()
        .connectTimeout(props.timeout)
        .followRedirects(HttpClient.Redirect.NEVER)
        .build()

    override fun fetch(orgId: String): String {
        require(orgId.all { it.isDigit() }) { "organization id must be digits" }
        val request = HttpRequest.newBuilder(URI.create(props.widgetUrl.replace("{id}", orgId)))
            .timeout(props.timeout)
            .header("User-Agent", props.userAgent)
            .header("Accept-Language", "ru-RU,ru;q=0.9")
            .GET().build()
        val response = http.send(request, HttpResponse.BodyHandlers.ofString(Charsets.UTF_8))
        if (response.statusCode() != Metadata.Widget.HTTP_OK) {
            throw WidgetFormatException("status ${response.statusCode()}")
        }
        return response.body()
    }
}

data class UpdateResult(val orgId: String, val added: Int, val error: String?)

/**
 * Copies new reviews from the Yandex Maps widget once a day. A failed fetch
 * (captcha, error, changed markup) is logged and skipped: saved reviews stay.
 * Captcha is never bypassed.
 */
@Service
class ReviewsUpdater(
    private val props: ReviewsProperties,
    private val client: WidgetClient,
    private val sources: ReviewSourceRepository,
    private val reviews: ReviewRepository,
    private val tx: TransactionTemplate,
    private val clock: Clock,
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @Scheduled(cron = "\${lcd.reviews.cron:0 17 4 * * *}", zone = "\${lcd.reviews.zone:Europe/Moscow}")
    fun scheduled() {
        if (props.enabled) updateAll()
    }

    fun updateAll(): List<UpdateResult> = props.organizations.map { update(it) }

    fun update(orgId: String): UpdateResult {
        val now = clock.instant()
        val parsed = try {
            WidgetParser(LocalDate.ofInstant(now, MOSCOW)).parse(orgId, client.fetch(orgId))
        } catch (e: Exception) {
            val reason = (e.message ?: e.javaClass.simpleName).take(Metadata.Widget.ERROR_MAX_LENGTH)
            log.warn("Reviews of {} not updated: {}", orgId, reason)
            tx.executeWithoutResult { saveError(orgId, reason, now) }
            return UpdateResult(orgId, 0, reason)
        }
        val added = tx.execute { saveParsed(orgId, parsed, now) } ?: 0
        log.info("Reviews of {} updated: {} new", orgId, added)
        return UpdateResult(orgId, added, null)
    }

    private fun saveError(orgId: String, reason: String, now: Instant) {
        val source = source(orgId)
        source.checkedAt = now
        source.lastError = reason
    }

    /** Updates the rating and adds reviews not seen before. Returns how many were added. */
    private fun saveParsed(orgId: String, parsed: ParsedWidget, now: Instant): Int {
        val source = source(orgId)
        source.rating = parsed.rating
        source.reviewsCount = parsed.reviewsCount
        source.ratingsCount = parsed.ratingsCount
        source.updatedAt = now
        source.checkedAt = now
        source.lastError = null

        val keys = parsed.reviews.map { it.externalKey }
        val known = mutableSetOf<String>()
        for (review in reviews.findAllByExternalKeyIn(keys)) {
            known.add(review.externalKey)
        }
        val fresh = mutableListOf<Review>()
        for (review in parsed.reviews) {
            if (!known.add(review.externalKey)) continue
            fresh.add(Review(orgId, review.externalKey, review.author, review.date, review.text, review.stars, now))
        }
        reviews.saveAll(fresh)
        return fresh.size
    }

    private fun source(orgId: String): ReviewSource =
        sources.findById(orgId).orElseGet { sources.save(ReviewSource(orgId)) }

    /** True when the organization was never checked or the last check is too old. */
    fun isStale(now: Instant = clock.instant()): Boolean {
        val checked = sources.findAllByOrgIdIn(props.organizations).associate { it.orgId to it.checkedAt }
        for (id in props.organizations) {
            val checkedAt = checked[id]
            if (checkedAt == null || checkedAt.plus(props.maxAge).isBefore(now)) return true
        }
        return false
    }

    private companion object {
        val MOSCOW: ZoneId = ZoneId.of(Metadata.Reviews.ZONE)
    }
}

/** After a restart, refresh soon if the daily run was missed. */
@Component
class ReviewsStartupRefresh(
    private val props: ReviewsProperties,
    private val updater: ReviewsUpdater,
    private val scheduler: TaskScheduler,
    private val clock: Clock,
) {
    @EventListener(ApplicationReadyEvent::class)
    fun onReady() {
        if (!props.enabled || !updater.isStale()) return
        scheduler.schedule({ updater.updateAll() }, clock.instant().plus(props.startupDelay))
    }
}
