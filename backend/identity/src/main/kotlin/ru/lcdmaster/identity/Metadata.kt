package ru.lcdmaster.identity

import ru.lcdmaster.common.Metadata as CommonMetadata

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

    /** Names of passkeys added without a name: provider or device and browser, and the date. */
    object PasskeyNames {
        const val PROVIDERS = "passkey-providers.json"
        const val ZONE = "Europe/Moscow"
        const val DATE_PATTERN = "dd.MM.yyyy"
        /** "{who}, {date}". */
        const val NAME = "auth.passkey.name"
        /** "{device} · {browser}". */
        const val DEVICE_BROWSER = CommonMetadata.Devices.DEVICE_BROWSER
        const val UNKNOWN = "auth.passkey.name.unknown"
        /** "{name} ({n})" for a name the employee already has. */
        const val REPEAT = "auth.passkey.name.repeat"
        /** Completed with a Device or Browser name (DeviceNames in common). */
        const val DEVICE_PREFIX = CommonMetadata.Devices.DEVICE_PREFIX
        const val BROWSER_PREFIX = CommonMetadata.Devices.BROWSER_PREFIX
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
