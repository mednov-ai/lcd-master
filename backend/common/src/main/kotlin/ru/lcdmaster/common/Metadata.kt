package ru.lcdmaster.common

/** Constants shared by several modules. Texts for codes live in messages.properties. */
object Metadata {
    /** Generic API error codes. */
    object Errors {
        const val NOT_FOUND = "error.not-found"
        const val STALE = "error.stale"
        const val BAD_REQUEST = "error.bad-request"
        const val VALIDATION = "error.validation"
        const val INTERNAL = "error.internal"
        const val AUTH_REQUIRED = "error.auth-required"
        const val ACCESS_DENIED = "error.access-denied"
    }

    /** In-memory rate limiter: above this many keys old ones are cleaned up. */
    object RateLimit {
        const val MAX_KEYS = 10_000
    }

    /** Form field codes used in validation annotations of several modules. */
    object Validation {
        const val REQUIRED = "validation.required"
        const val TOO_LONG = "validation.too-long"
        const val TOO_MANY = "validation.too-many"
    }
}
