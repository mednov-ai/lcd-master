package ru.lcdmaster.reviews

/** Constants of the reviews module. Texts for codes live in messages.properties. */
object Metadata {
    object Errors {
        const val NOT_FOUND = "review.not-found"
    }

    object Reviews {
        /** Only reviews with this many stars are shown on the site. */
        const val SHOWN_STARS = "5.0"
        const val ADMIN_LIMIT = 200
        const val PUBLIC_CACHE_MINUTES = 10L
        const val ZONE = "Europe/Moscow"
    }

    object Widget {
        const val HTTP_OK = 200
        /** Longest error text kept for the admin. */
        const val ERROR_MAX_LENGTH = 200
        const val KEY_LENGTH = 40
    }

    /** Defaults of lcd.reviews.* settings. */
    object Defaults {
        const val TIMEOUT_SECONDS = 15L
        const val MAX_AGE_HOURS = 23L
        const val STARTUP_DELAY_SECONDS = 30L
        const val PUBLIC_LIMIT = 30
    }
}
