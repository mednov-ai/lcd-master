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
        /** Account name of the employee who took a request, as long as the column. */
        const val STAFF_NAME_MAX = 200
        /** A visit is planned at most this far ahead. */
        const val VISIT_DAYS_MAX = 60L
        const val NOTE_MAX = 500
        const val EVENT_TEXT_MAX = 500
    }
}
