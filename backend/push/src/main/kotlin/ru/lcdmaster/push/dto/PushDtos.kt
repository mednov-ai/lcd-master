package ru.lcdmaster.push.dto

import jakarta.validation.Valid
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.time.Instant
import java.util.UUID
import ru.lcdmaster.push.Metadata
import ru.lcdmaster.common.Metadata as CommonMetadata

/** Notifications of the signed-in employee; [available] is false without VAPID keys, then the block is hidden. */
data class PushStatus(val available: Boolean, val publicKey: String?, val devices: List<PushDevice>)

/** A device of the employee; its push address is never given out. */
data class PushDevice(val id: UUID, val name: String, val createdAt: Instant, val lastSentAt: Instant?)

/** The browser's PushSubscription.toJSON(): the push service address and the keys to encrypt for it. */
data class PushSubscriptionForm(
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = Metadata.Push.ENDPOINT_MAX, message = Metadata.Errors.ENDPOINT_INVALID)
    val endpoint: String? = null,
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    @field:Valid
    val keys: PushKeys? = null,
)

data class PushKeys(
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = Metadata.Push.P256DH_MAX, message = Metadata.Errors.KEYS_INVALID)
    val p256dh: String? = null,
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = Metadata.Push.AUTH_MAX, message = Metadata.Errors.KEYS_INVALID)
    val auth: String? = null,
)

/** How many devices the test notification went to. */
data class PushTestResult(val sent: Int)

/** What the service worker shows; [path] is relative to the admin, [tag] keeps one notification per request. */
data class PushMessage(val title: String, val body: String, val path: String, val tag: String)
