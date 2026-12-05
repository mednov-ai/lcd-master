package ru.lcdmaster.requests

/** Constants of the requests module. Texts for codes live in messages.properties. */
object Metadata {
    object Errors {
        const val ACCEPTED = "request.accepted"
        const val TOO_MANY = "request.too-many"
        const val CONSENT_REQUIRED = "request.consent.required"
        const val PHONE_INVALID = "request.phone.invalid"
        const val MODEL_REQUIRED = "request.model.required"
        const val NOT_FOUND = "request.not-found"
        const val ORDER_EXISTS = "request.order.exists"
    }

    object Shop {
        const val PHONE = "+7 (963) 656-43-12"
    }

    object Limits {
        /** Requests from one address per window. */
        const val SUBMIT_PER_WINDOW = 5
        const val SUBMIT_WINDOW_MINUTES = 10L
        /** Rate-limit key prefix of a Telegram user instead of an address. */
        const val TELEGRAM_KEY_PREFIX = "tg:"
        const val PAGE_SIZE = 20
        const val MAX_PAGE_SIZE = 100
        const val NAME_MAX = 80
        const val PHONE_MAX = 32
        const val MODEL_SLUG_MAX = 160
        const val SERVICES_MAX = 30
        const val COMMENT_MAX = 1000
    }
}
