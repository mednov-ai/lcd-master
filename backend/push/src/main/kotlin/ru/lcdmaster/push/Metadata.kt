package ru.lcdmaster.push

/** Constants of the push module (specs/staff-web-push). Texts for codes live in messages.properties. */
object Metadata {
    object Errors {
        /** Notifications were asked to be enabled, but the server has no VAPID keys. */
        const val PUSH_OFF = "push.off"
        /** The subscription address is not one of the push services in [Push.HOSTS]. */
        const val ENDPOINT_INVALID = "push.endpoint.invalid"
        /** The browser keys of a subscription are not P-256 and a 16-byte secret. */
        const val KEYS_INVALID = "push.keys.invalid"
    }

    /** Texts of notifications; the service worker shows them as they come. */
    object Texts {
        const val NEW_TITLE = "push.request.title"
        /** {0} model, {1} name. */
        const val NEW_BODY = "push.request.body"
        const val NEW_BODY_MODEL = "push.request.body-model"
        const val NEW_BODY_NAME = "push.request.body-name"
        const val NEW_BODY_EMPTY = "push.request.body-empty"
        const val TEST_TITLE = "push.test.title"
        const val TEST_BODY = "push.test.body"
        const val UNKNOWN_DEVICE = "push.device.unknown"
    }

    object Push {
        /**
         * Push services a subscription may point to (protection from requests to arbitrary addresses).
         * A leading dot matches any subdomain.
         */
        val HOSTS = listOf(
            "fcm.googleapis.com",
            ".push.apple.com",
            "updates.push.services.mozilla.com",
            ".notify.windows.com",
        )
        const val SCHEME = "https"
        /** A notification older than a day is of no use: the request is already in the admin. */
        const val TTL_SECONDS = 86_400L
        const val URGENCY = "high"
        const val TIMEOUT_SECONDS = 10L
        const val DEVICES_MAX = 10
        const val ENDPOINT_MAX = 1000
        /** base64url of a 65-byte P-256 point and of a 16-byte auth secret. */
        const val P256DH_MAX = 100
        const val AUTH_MAX = 30
        const val DEVICE_NAME_MAX = 100
        /** Where a click on a new request notification leads, relative to the admin. */
        const val REQUESTS_PATH = "requests?status=NEW"
        const val TEST_PATH = "security"
        const val TEST_TAG = "test"
        const val CREATED = 201
        /** The subscription is gone: the browser unsubscribed or the app was removed. */
        val GONE = setOf(404, 410)
    }

    /** VAPID (RFC 8292): the server identifies itself to push services with a signed token. */
    object Vapid {
        const val TOKEN_HOURS = 12L
        const val CURVE = "secp256r1"
        const val PUBLIC_KEY_BYTES = 65
        const val PRIVATE_KEY_BYTES = 32
        const val GENERATE_FLAG = "lcd.push-generate-keys"
    }

    /** Notifications go out after the commit on a small pool: a slow push service never holds a request. */
    object Async {
        const val EXECUTOR = "pushExecutor"
        const val THREADS = 2
        const val QUEUE = 500
        const val THREAD_PREFIX = "push-"
    }
}
