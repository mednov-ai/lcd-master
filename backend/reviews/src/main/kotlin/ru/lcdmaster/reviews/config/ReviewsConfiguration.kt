package ru.lcdmaster.reviews.config

import java.time.Duration
import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Configuration
import org.springframework.scheduling.annotation.EnableScheduling
import ru.lcdmaster.reviews.Metadata

/**
 * Daily copy of reviews from the official Yandex Maps reviews widget.
 * [organizations] are Yandex Maps organization ids of the shop points.
 */
@ConfigurationProperties("lcd.reviews")
data class ReviewsProperties(
    val enabled: Boolean = true,
    val organizations: List<String> = emptyList(),
    val widgetUrl: String = "https://yandex.ru/maps-reviews-widget/{id}?comments",
    val orgUrl: String = "https://yandex.ru/maps/org/lcd_master/{id}/reviews",
    val timeout: Duration = Duration.ofSeconds(Metadata.Defaults.TIMEOUT_SECONDS),
    val userAgent: String = "Mozilla/5.0 (compatible; LCD-Master-site/1.0)",
    /** Startup refresh happens only if the last check is older than this. */
    val maxAge: Duration = Duration.ofHours(Metadata.Defaults.MAX_AGE_HOURS),
    val startupDelay: Duration = Duration.ofSeconds(Metadata.Defaults.STARTUP_DELAY_SECONDS),
    val publicLimit: Int = Metadata.Defaults.PUBLIC_LIMIT,
)

@Configuration
@EnableScheduling
@EnableConfigurationProperties(ReviewsProperties::class)
class ReviewsConfiguration
