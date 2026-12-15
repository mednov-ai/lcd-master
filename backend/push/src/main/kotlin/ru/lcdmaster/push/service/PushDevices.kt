package ru.lcdmaster.push.service

import java.net.URI
import java.net.URISyntaxException
import java.security.GeneralSecurityException
import java.time.Clock
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.error.conflict
import ru.lcdmaster.common.error.fieldError
import ru.lcdmaster.common.error.notFound
import ru.lcdmaster.common.service.DeviceNames
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.push.Metadata
import ru.lcdmaster.push.config.PushProperties
import ru.lcdmaster.push.dto.PushDevice
import ru.lcdmaster.push.dto.PushMessage
import ru.lcdmaster.push.dto.PushStatus
import ru.lcdmaster.push.dto.PushSubscriptionForm
import ru.lcdmaster.push.dto.PushTestResult
import ru.lcdmaster.push.entity.PushSubscription
import ru.lcdmaster.push.repo.PushSubscriptionRepository

/**
 * Devices of an employee that get notifications (specs/staff-web-push). A browser is one subscription:
 * enabled again from another account, it moves to that account. Up to ten devices per account.
 */
@Service
class PushDevices(
    private val subscriptions: PushSubscriptionRepository,
    private val properties: PushProperties,
    private val deviceNames: DeviceNames,
    private val messages: Messages,
    private val clock: Clock,
    private val sender: PushSender?,
) {
    @Transactional(readOnly = true)
    fun status(accountId: UUID): PushStatus {
        val key = if (properties.enabled) properties.vapidPublicKey.trim() else null
        return PushStatus(properties.enabled, key, devices(accountId))
    }

    @Transactional
    fun enable(accountId: UUID, form: PushSubscriptionForm, userAgent: String?): PushDevice {
        if (!properties.enabled) conflict(Metadata.Errors.PUSH_OFF)
        val endpoint = form.endpoint!!.trim()
        checkEndpoint(endpoint)
        val keys = form.keys!!
        checkKeys(keys.p256dh!!, keys.auth!!)
        val name = deviceNames.name(userAgent) ?: messages.get(Metadata.Texts.UNKNOWN_DEVICE)
        var subscription = subscriptions.findByEndpoint(endpoint)
        if (subscription == null) {
            subscription = PushSubscription(accountId, endpoint, keys.p256dh, keys.auth, name, clock.instant())
        } else {
            subscription.accountId = accountId
            subscription.p256dh = keys.p256dh
            subscription.auth = keys.auth
            subscription.deviceName = name
        }
        val saved = subscriptions.save(subscription)
        dropOldest(accountId)
        return view(saved)
    }

    @Transactional
    fun remove(accountId: UUID, id: UUID) {
        val subscription = subscriptions.findById(id).orElse(null)
        if (subscription == null || subscription.accountId != accountId) notFound()
        subscriptions.delete(subscription)
    }

    /** A test notification to every device of the account; returns how many took it. */
    @Transactional
    fun test(accountId: UUID): PushTestResult {
        val sender = this.sender ?: conflict(Metadata.Errors.PUSH_OFF)
        val message = PushMessage(
            messages.get(Metadata.Texts.TEST_TITLE),
            messages.get(Metadata.Texts.TEST_BODY),
            Metadata.Push.TEST_PATH,
            Metadata.Push.TEST_TAG,
        )
        var sent = 0
        for (subscription in subscriptions.findAllByAccountIdOrderByCreatedAtAsc(accountId)) {
            if (sender.send(subscription, message) == SendResult.SENT) sent++
        }
        return PushTestResult(sent)
    }

    private fun devices(accountId: UUID): List<PushDevice> =
        subscriptions.findAllByAccountIdOrderByCreatedAtAsc(accountId).map { view(it) }

    private fun dropOldest(accountId: UUID) {
        val own = subscriptions.findAllByAccountIdOrderByCreatedAtAsc(accountId)
        val extra = own.size - Metadata.Push.DEVICES_MAX
        if (extra > 0) subscriptions.deleteAll(own.take(extra))
    }

    /** Only https addresses of the known push services, without a port (no requests to arbitrary hosts). */
    @Suppress("SwallowedException")
    private fun checkEndpoint(endpoint: String) {
        val uri: URI
        try {
            uri = URI(endpoint)
        } catch (e: URISyntaxException) {
            fieldError(FIELD_ENDPOINT, Metadata.Errors.ENDPOINT_INVALID)
        }
        val host = uri.host?.lowercase() ?: fieldError(FIELD_ENDPOINT, Metadata.Errors.ENDPOINT_INVALID)
        val schemeOk = uri.scheme == Metadata.Push.SCHEME && uri.port == -1
        val known = properties.hosts.any { allowed ->
            if (allowed.startsWith(".")) host.endsWith(allowed) else host == allowed
        }
        val secure = schemeOk || properties.plainHttp
        if (!secure || !known || uri.userInfo != null) fieldError(FIELD_ENDPOINT, Metadata.Errors.ENDPOINT_INVALID)
    }

    /** The browser key must be a point on P-256 and the auth secret 16 bytes, or nothing could be encrypted. */
    @Suppress("SwallowedException")
    private fun checkKeys(p256dh: String, auth: String) {
        var valid: Boolean
        try {
            EcKeys.publicKey(EcKeys.decode(p256dh))
            valid = EcKeys.decode(auth).size == AUTH_BYTES
        } catch (e: IllegalArgumentException) {
            valid = false
        } catch (e: GeneralSecurityException) {
            valid = false
        }
        if (!valid) fieldError(FIELD_KEYS, Metadata.Errors.KEYS_INVALID)
    }

    private fun view(s: PushSubscription) = PushDevice(s.id!!, s.deviceName, s.createdAt, s.lastSentAt)

    private companion object {
        const val FIELD_ENDPOINT = "endpoint"
        const val FIELD_KEYS = "keys"
        const val AUTH_BYTES = 16
    }
}
