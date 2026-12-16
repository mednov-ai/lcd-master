package ru.lcdmaster.orders

/** Constants of the orders module. Texts for codes live in messages.properties. */
object Metadata {
    object Errors {
        const val NOT_FOUND = "order.not-found"
        const val POINT_NOT_FOUND = "order.point.not-found"
        const val PHONE_INVALID = "order.phone.invalid"
        const val DEVICE_REQUIRED = "order.device.required"
        const val SERVICES_NEED_MODEL = "order.services.model-required"
        const val STATUS_TRANSITION = "order.status.transition"
        const val STATUS_MASTER = "order.status.master"
        const val NOT_YOUR_ORDER = "order.master.not-yours"
        const val MASTER_TAKEN = "order.master.taken"
        const val MASTER_NOT_FOUND = "order.master.not-found"
        const val ISSUED_READ_ONLY = "order.issued.read-only"
        const val ISSUE_STATUS = "order.issue.status"
        const val ITEM_NOT_FOUND = "order.item.not-found"
        const val NOTHING_TO_AGREE = "order.agree.nothing"
        const val NUMBER_EXHAUSTED = "order.number.exhausted"
        const val ISSUE_ACTION = "order.status.issue-action"
        const val WARRANTY_RANGE = "order.warranty.range"
        const val TRACK_TOO_MANY = "order.track.too-many"
    }

    /** Status names for messages: key is NAME_PREFIX plus the enum name, e.g. order.status.name.READY. */
    object Status {
        const val NAME_PREFIX = "order.status.name."
    }

    /** Number for people: letter, random word from table order_word and two random digits (AGENTS.md). */
    object Number {
        const val MAX = 16
        const val DIGITS_BOUND = 100
        const val DIGITS_FORMAT = "%02d"
        const val SEPARATOR = "-"
        /** New number tries before giving up; a repeat is rare with a large dictionary. */
        const val ATTEMPTS = 10
        /** The letter before the word lives in messages.properties: no Cyrillic in code. */
        const val PREFIX = "order.number.prefix"
    }

    /** Secret code of the tracking link: random bytes in base64url without padding. */
    object Tracking {
        const val CODE_BYTES = 16
        const val CODE_MAX = 32
        /** Characters of a base64url code; anything else is "not found" without a database query. */
        const val CODE_PATTERN = "[A-Za-z0-9_-]{1,32}"
        /** Lookups from one address per window: enough for a customer, too few to guess codes. */
        const val PER_WINDOW = 30
        const val WINDOW_MINUTES = 10L
        /** After issue the page lives for the warranty plus this many days. */
        const val DAYS_AFTER_WARRANTY = 30L
        const val NOINDEX_HEADER = "X-Robots-Tag"
        const val NOINDEX = "noindex, nofollow"
        /** Orders a customer channel lists: a chat message is not read further. */
        const val CLIENT_ORDERS_MAX = 10
    }

    /** "Time to remind" about orders (specs/response-speed). */
    object Reminders {
        /** Ready and not collected this long without a contact. */
        const val READY_DAYS = 3L
        /** Waiting for approval this long without a contact. */
        const val APPROVAL_HOURS = 4L
        /** Rows of one group at most. */
        const val GROUP_MAX = 50
    }

    object Limits {
        const val PAGE_SIZE = 20
        const val MAX_PAGE_SIZE = 100
        const val NAME_MAX = 80
        const val DEVICE_MAX = 200
        const val IMEI_MAX = 40
        const val APPEARANCE_MAX = 500
        const val KIT_MAX = 500
        const val PROBLEM_MAX = 1000
        const val DIAGNOSIS_MAX = 2000
        const val COMMENT_MAX = 1000
        const val SERVICE_NAME_MAX = 120
        const val ITEMS_MAX = 30
        const val PRICE_MIN = 0L
        const val PRICE_MAX = 1_000_000L
        const val WARRANTY_DAYS_MAX = 730L
        const val PAST_ORDERS = 10
    }

    object Search {
        /** A query with fewer digits is not treated as a phone. */
        const val PHONE_MIN_DIGITS = 4
    }

    object Defaults {
        /** Warranty offered at issue until the owner sets lcd.orders.default-warranty-days. */
        const val WARRANTY_DAYS = 90
    }

    /** Settings under lcd.orders in application.yaml. */
    object Settings {
        const val PREFIX = "lcd.orders"
    }
}
