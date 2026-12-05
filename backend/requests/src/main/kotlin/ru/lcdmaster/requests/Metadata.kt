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
    }

    object Shop {
        const val PHONE = "+7 (963) 656-43-12"
    }

    object Limits {
        /** Requests from one address per window. */
        const val SUBMIT_PER_WINDOW = 5
        const val SUBMIT_WINDOW_MINUTES = 10L
        const val PAGE_SIZE = 20
        const val MAX_PAGE_SIZE = 100
        const val NAME_MAX = 80
        const val PHONE_MAX = 32
        const val MODEL_SLUG_MAX = 160
        const val SERVICES_MAX = 30
        const val COMMENT_MAX = 1000
    }

    /** Russian phone numbers. */
    object Phone {
        const val ALLOWED_CHARS = " +-()"
        /** Digits with the country code: 7XXXXXXXXXX or 8XXXXXXXXXX. */
        const val FULL_LENGTH = 11
        /** Digits without the country code. */
        const val LOCAL_LENGTH = 10
        /** First digit of the local number: 9 for mobile, 3, 4 and 8 for city numbers. */
        const val FIRST_DIGITS = "3489"
    }
}
