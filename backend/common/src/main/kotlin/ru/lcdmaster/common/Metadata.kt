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
        const val PASSWORD_CHANGE_REQUIRED = "error.password-change-required"
        const val UPLOAD_TOO_BIG = "error.upload-too-big"
    }

    /**
     * Access rules for @PreAuthorize by staff role (specs/staff-roles).
     * Names follow who may call: ADMIN only, sellers, masters, or any employee.
     */
    object Access {
        const val ADMIN = "hasRole('ADMIN')"
        const val SELLER = "hasAnyRole('ADMIN','SELLER')"
        const val MASTER = "hasAnyRole('ADMIN','MASTER')"
        const val STAFF = "hasAnyRole('ADMIN','MASTER','SELLER')"
        /** Any signed-in employee, including one who still has to change a temporary password. */
        const val SIGNED_IN = "isAuthenticated()"
        const val ROLE_PREFIX = "ROLE_"
        /** Granted instead of roles until a temporary password is changed. */
        const val PASSWORD_CHANGE_REQUIRED = "PASSWORD_CHANGE_REQUIRED"
    }

    object Logging {
        /** Exception causes named in a database error line. */
        const val MAX_CAUSES = 5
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
        const val PRICE_MIN = "validation.price.min"
        const val PRICE_MAX = "validation.price.max"
    }

    /** Russian phone numbers, stored as +7XXXXXXXXXX (requests, orders). */
    object Phone {
        const val ALLOWED_CHARS = " +-()"
        /** Digits with the country code: 7XXXXXXXXXX or 8XXXXXXXXXX. */
        const val FULL_LENGTH = 11
        /** Digits without the country code. */
        const val LOCAL_LENGTH = 10
        /** First digit of the local number: 9 for mobile, 3, 4 and 8 for city numbers. */
        const val FIRST_DIGITS = "3489"
        /** Raw input length limit for phone fields. */
        const val INPUT_MAX = 32
    }

    /** Device and browser named from a User-Agent: passkeys and push notifications. */
    object Devices {
        /** "{device} · {browser}". */
        const val DEVICE_BROWSER = "auth.passkey.name.device-browser"
        /** Completed with a Device or Browser name. */
        const val DEVICE_PREFIX = "auth.passkey.device."
        const val BROWSER_PREFIX = "auth.passkey.browser."
    }
}
