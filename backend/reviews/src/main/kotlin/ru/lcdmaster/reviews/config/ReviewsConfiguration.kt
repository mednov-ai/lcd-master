package ru.lcdmaster.reviews.config

import java.time.Duration
import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Configuration
import org.springframework.scheduling.annotation.EnableScheduling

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
    val timeout: Duration = Duration.ofSeconds(15),
    val userAgent: String = "Mozilla/5.0 (compatible; LCD-Master-site/1.0)",
    /** Startup refresh happens only if the last check is older than this. */
    val maxAge: Duration = Duration.ofHours(23),
    val startupDelay: Duration = Duration.ofSeconds(30),
    val publicLimit: Int = 30,
)

@Configuration
@EnableScheduling
@EnableConfigurationProperties(ReviewsProperties::class)
class ReviewsConfiguration
