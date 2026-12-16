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
        const val TRANSITION = "request.transition"
        /** An order is made only from an open request. */
        const val CLOSED = "request.closed"
        const val VISIT_PAST = "request.visit.past"
        /** {0} days. */
        const val VISIT_FAR = "request.visit.far"
        const val POINT_NOT_FOUND = "request.point.not-found"
        const val COMMENT_REQUIRED = "request.cancel.comment-required"
        /** A placeholder of a message template that is not in [Templates.TOKENS]; {0} the placeholder. */
        const val TEMPLATE_TOKEN = "request.template.token"
        const val TEMPLATE_NOT_FOUND = "request.template.not-found"
        /** A manual request names a model from the catalog or a model as typed, not both. */
        const val MODEL_BOTH = "request.model.both"
    }

    /** History texts of status changes; the author is shown apart. */
    object Events {
        const val TAKE = "request.event.take"
        const val TAKE_TELEGRAM = "request.event.take-telegram"
        /** {0} day and time, {1} point. */
        const val VISIT = "request.event.visit"
        /** {0} reason. */
        const val CANCEL = "request.event.cancel"
        /** {0} reason, {1} comment. */
        const val CANCEL_COMMENT = "request.event.cancel-comment"
        const val REOPEN = "request.event.reopen"
        /** Completed with a ContactChannel name: "called", "wrote in WhatsApp". */
        const val CONTACT_PREFIX = "request.event.contact."
        /** Completed with a manual RequestSource name: "request by a call". */
        const val CREATED_PREFIX = "request.event.created."
        /** {0} order number. */
        const val ORDER = "request.event.order"
        /** Completed with a CancelReason name. */
        const val REASON_PREFIX = "request.cancel-reason."
        const val TIME_FORMAT = "dd.MM HH:mm"
    }

    object Time {
        /** "Today" of visits and the time in history texts. */
        const val ZONE = "Europe/Moscow"
    }

    object Shop {
        const val PHONE = "+7 (963) 656-43-12"
    }

    /** Response to a request (specs/response-speed). */
    object Response {
        /** A request answered later than this waited too long. */
        const val NORM_MINUTES = 5L
        /** Rows of "longer than the norm" in the report. */
        const val SLOW_MAX = 50
        const val DAY_DAYS = 1L
        const val WEEK_DAYS = 7L
        const val MONTH_DAYS = 30L
    }

    /** "Time to remind" about requests (specs/response-speed). */
    object Reminders {
        /** The visit passed this long ago and nobody has contacted the customer since. */
        const val NO_SHOW_AFTER_MINUTES = 60L
        /** In work without a contact this long. */
        const val SILENT_HOURS = 24L
        /** Refusals "too expensive" of these last days. */
        const val EXPENSIVE_DAYS = 7L
        /** Rows of one group at most. */
        const val GROUP_MAX = 50
    }

    /** Messages to customers (specs/client-contact). */
    object Templates {
        /** Placeholders a template may use; the browser fills them. */
        val TOKENS = setOf("name", "model", "problem", "price", "address", "number", "total")
        /** A placeholder: a word in braces. */
        const val TOKEN_PATTERN = "\\{([a-zA-Z]+)}"
        const val BODY_MAX = 1000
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
        /** A model typed by hand in a manual request, as long as the column. */
        const val MODEL_NAME_MAX = 200
        const val SERVICES_MAX = 30
        const val COMMENT_MAX = 1000
        /** Account name of the employee who took a request, as long as the column. */
        const val STAFF_NAME_MAX = 200
        /** A visit is planned at most this far ahead. */
        const val VISIT_DAYS_MAX = 60L
        const val NOTE_MAX = 500
        const val EVENT_TEXT_MAX = 500
    }
}
