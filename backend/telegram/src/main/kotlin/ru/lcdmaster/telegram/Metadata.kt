package ru.lcdmaster.telegram

/** Constants of the telegram module. Texts for codes live in messages.properties. */
object Metadata {
    object Errors {
        const val WEBHOOK_FORBIDDEN = "telegram.webhook.forbidden"
    }

    /** Texts the bot sends; keys of messages.properties. */
    object Texts {
        const val WELCOME = "telegram.welcome"
        const val OPEN_BUTTON = "telegram.open-button"
        const val MENU_BUTTON = "telegram.menu-button"
        const val HINT = "telegram.hint"
        const val PHONE_LINKED = "telegram.phone-linked"
        const val PHONE_FOREIGN = "telegram.phone-foreign"
        const val PHONE_INVALID = "telegram.phone-invalid"
    }

    object Api {
        const val DEFAULT_URL = "https://api.telegram.org"
        const val TIMEOUT_SECONDS = 10L
        const val SECRET_HEADER = "X-Telegram-Bot-Api-Secret-Token"
        const val WEBHOOK_PATH = "/api/v1/telegram/webhook"
        const val MINI_APP_PATH = "/tg/"
        /** The bot needs only messages: commands, contacts and text. */
        const val UPDATE_TYPE = "message"
        const val START_COMMAND = "/start"
    }

    /** Launch data of the mini app (core.telegram.org/bots/webapps). */
    object InitData {
        const val HEADER = "X-Telegram-Init-Data"
        const val KEY_SEED = "WebAppData"
        const val HMAC = "HmacSHA256"
        const val HASH_FIELD = "hash"
        const val AUTH_DATE_FIELD = "auth_date"
        const val USER_FIELD = "user"
        /** Launch data older than a day is refused (specs/telegram-mini-app). */
        const val MAX_AGE_SECONDS = 86_400L
        /** Clock difference allowed for a launch "from the future". */
        const val CLOCK_SKEW_SECONDS = 60L
        const val PATHS = "/api/v1/tg/**"
    }

    object Limits {
        /** Orders opened by code kept per Telegram user; the oldest are dropped. */
        const val OPENED_CODES_MAX = 50
    }
}
