package ru.lcdmaster.identity

/** Constants of the identity module. Texts for codes live in messages.properties. */
object Metadata {
    object Errors {
        const val BAD_CREDENTIALS = "auth.bad-credentials"
        const val TOO_MANY_ATTEMPTS = "auth.too-many-attempts"
        const val PASSKEY_NOT_PENDING = "auth.passkey.not-pending"
        const val PASSKEY_FAILED = "auth.passkey.failed"
        const val PASSKEY_FOREIGN = "auth.passkey.foreign"
        const val PASSKEY_ADD_FAILED = "auth.passkey.add-failed"
        const val PASSKEY_NOT_FOUND = "auth.passkey.not-found"
        const val PASSKEY_PASSWORD_REQUIRED = "auth.passkey.password-required"
        const val PASSWORD_CURRENT_WRONG = "auth.password.current-wrong"
        const val PASSWORD_SAME = "auth.password.same"
        const val STAFF_NOT_FOUND = "staff.not-found"
        const val STAFF_DUPLICATE = "staff.duplicate"
        const val STAFF_LAST_ADMIN = "staff.last-admin"
    }

    object Account {
        const val USERNAME_PATTERN = "[A-Za-z0-9._-]{3,60}"
        const val USERNAME_MAX = 60
        const val PASSWORD_MIN = 8
        const val PASSWORD_MAX = 128
        const val PASSKEY_LABEL_MAX = 80
        const val NAME_MAX = 120
    }

    /** Session attributes of the two-step sign-in. */
    object Session {
        const val PENDING_USER = "lcd.pendingUser"
        const val PENDING_AT = "lcd.pendingAt"
        const val REQUEST_OPTIONS = "lcd.passkeyRequestOptions"
        const val CREATION_OPTIONS = "lcd.passkeyCreationOptions"
        /** Time to confirm the passkey after the password. */
        const val PENDING_TTL_MINUTES = 5L
    }

    /** Failed sign-ins per username and per address. */
    object Login {
        const val FAILED_LIMIT = 10
        const val WINDOW_MINUTES = 15L
        const val KEEP_DAYS = 1L
    }

    object Validation {
        const val PASSWORD_LENGTH = "validation.password.length"
        const val USERNAME_FORMAT = "validation.username.format"
        const val ROLES_REQUIRED = "validation.roles.required"
    }
}
