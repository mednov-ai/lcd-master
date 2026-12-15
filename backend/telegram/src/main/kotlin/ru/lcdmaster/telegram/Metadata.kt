package ru.lcdmaster.telegram

/** Constants of the telegram module. Texts for codes live in messages.properties. */
object Metadata {
    object Errors {
        const val WEBHOOK_FORBIDDEN = "telegram.webhook.forbidden"
        /** A link to the bot was asked for, but the bot is off (no token or name). */
        const val BOT_OFF = "telegram.bot.off"
    }

    /** Texts the bot sends to customers; keys of messages.properties. */
    object Texts {
        const val WELCOME = "telegram.welcome"
        const val HINT = "telegram.hint"
        const val PHONE_LINKED = "telegram.phone-linked"
        const val PHONE_UNLINKED = "telegram.phone-unlinked"
        const val PHONE_FOREIGN = "telegram.phone-foreign"
        const val PHONE_INVALID = "telegram.phone-invalid"
        const val ORDERS_NONE = "telegram.orders.none"
        const val ORDERS_TITLE = "telegram.orders.title"
        /** {0} number, {1} device, {2} status name. */
        const val CARD = "telegram.order.card"
        const val CARD_SUM = "telegram.order.sum"
        const val TRACK_LINK = "telegram.order.link"
        const val SUM = "telegram.sum"
        const val SUM_FROM = "telegram.sum-from"
    }

    /** Buttons under the input field of a customer and under a request in an employee's chat. */
    object Buttons {
        const val ORDERS = "telegram.button.orders"
        const val SHARE_PHONE = "telegram.button.share-phone"
        const val UNLINK_PHONE = "telegram.button.unlink-phone"
        const val TAKE = "telegram.button.take"
        const val OPEN_ADMIN = "telegram.button.open-admin"
    }

    /** Messages about order statuses (specs/telegram-bot); a status without a text sends nothing. */
    object Notify {
        /** {0} number, {1} device. */
        const val ACCEPTED = "telegram.notify.accepted"
        /** {0} number, {1} new sum, {2} phone. */
        const val APPROVAL = "telegram.notify.approval"
        /** {0} number, {1} device, {2} address. */
        const val READY = "telegram.notify.ready"
        const val REFUSED = "telegram.notify.refused"
        /** {0} number. */
        const val ISSUED = "telegram.notify.issued"
    }

    /** Repair requests in the private chats of linked employees. */
    object Staff {
        const val TITLE = "telegram.staff.title"
        const val MODEL = "telegram.staff.model"
        const val ITEM = "telegram.staff.item"
        const val ITEM_NO_PRICE = "telegram.staff.item-no-price"
        const val TOTAL = "telegram.staff.total"
        const val NAME = "telegram.staff.name"
        const val PHONE = "telegram.staff.phone"
        const val COMMENT = "telegram.staff.comment"
        const val STATUS = "telegram.staff.status"
        const val TAKEN_BY_YOU = "telegram.staff.taken-by-you"
        const val TAKEN_BY = "telegram.staff.taken-by"
        const val TAKEN = "telegram.staff.taken"
        const val NO_RIGHTS = "telegram.staff.no-rights"
        const val STATUS_NEW = "telegram.staff.status.new"
        /** Outcome of the call shown under the request (specs/telegram-bot). */
        const val IN_PROGRESS = "telegram.staff.outcome.in-progress"
        /** {0} day and time, {1} point. */
        const val WAITING = "telegram.staff.outcome.waiting"
        /** {0} reason. */
        const val CANCELLED = "telegram.staff.outcome.cancelled"
        const val CANCELLED_PLAIN = "telegram.staff.outcome.cancelled-plain"
        /** {0} order number. */
        const val DONE = "telegram.staff.outcome.done"
        const val DONE_PLAIN = "telegram.staff.outcome.done-plain"
        /** {0} outcome, {1} employee. */
        const val BY = "telegram.staff.outcome.by"
        /** Texts of refusal reasons are shared with the admin; completed with a CancelReason name. */
        const val REASON_PREFIX = "request.cancel-reason."
        /** callback_data of "Take": the prefix and the request id (36 chars, within the 64-byte limit). */
        const val TAKE_PREFIX = "take:"
        const val UUID_PATTERN = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"
        const val ADMIN_PATH = "/admin/requests"
        const val TIME_FORMAT = "dd.MM HH:mm"
        const val ZONE = "Europe/Moscow"
    }

    /** Linking the Telegram of an employee to the admin account (specs/telegram-bot). */
    object Link {
        /** /start payload: the prefix and the code; tracking codes are 22 chars without a prefix. */
        const val START_PREFIX = "staff_"
        const val CODE_PATTERN = "[A-Za-z0-9_-]{32}"
        /** 24 random bytes give 32 base64url chars; with the prefix 38, within the 64-char /start limit. */
        const val CODE_BYTES = 24
        const val TTL_MINUTES = 10L
        const val HASH = "SHA-256"
        const val BOT_URL = "https://t.me/"
        const val START_PARAM = "?start="
        /** {0} account name. */
        const val LINKED = "telegram.link.done"
        const val EXPIRED = "telegram.link.expired"
    }

    object Api {
        const val DEFAULT_URL = "https://api.telegram.org"
        const val TIMEOUT_SECONDS = 10L
        const val SECRET_HEADER = "X-Telegram-Bot-Api-Secret-Token"
        const val WEBHOOK_PATH = "/api/v1/telegram/webhook"
        /** Private messages and button presses under requests. */
        const val UPDATE_MESSAGE = "message"
        const val UPDATE_CALLBACK = "callback_query"
        const val START_COMMAND = "/start"
        const val PRIVATE_CHAT = "private"
        const val TRACK_PATH = "/o/"
        /** Telegram answers 403 when the user blocked the bot. */
        const val FORBIDDEN = 403
        const val HTTP_OK = 200
    }

    /** The tracking code after /start: 16 random bytes in base64url (orders module). */
    object Start {
        const val CODE_PATTERN = "[A-Za-z0-9_-]{22}"
    }

    /** Messages go out after the commit on a small pool: a slow Telegram never holds a staff request. */
    object Async {
        const val EXECUTOR = "telegramExecutor"
        const val THREADS = 2
        const val QUEUE = 500
        const val THREAD_PREFIX = "telegram-"
    }

    object Limits {
        /** Orders opened by code kept per Telegram user; the oldest are dropped. */
        const val OPENED_CODES_MAX = 50
    }

    object Shop {
        /** Phone for approval when the point of the order has none. */
        const val PHONE = "+7 (963) 656-43-12"
    }
}
