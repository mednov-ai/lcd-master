package ru.lcdmaster.push.service

import java.io.IOException
import java.net.InetSocketAddress
import java.net.ProxySelector
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.time.Clock
import java.time.Duration
import org.slf4j.LoggerFactory
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression
import org.springframework.stereotype.Service
import ru.lcdmaster.push.Metadata
import ru.lcdmaster.push.config.PushConfiguration
import ru.lcdmaster.push.config.PushProperties
import ru.lcdmaster.push.dto.PushMessage
import ru.lcdmaster.push.entity.PushSubscription
import ru.lcdmaster.push.repo.PushSubscriptionRepository
import tools.jackson.databind.json.JsonMapper

/** What became of one notification. */
enum class SendResult { SENT, GONE, FAILED }

/**
 * Sends one encrypted notification to one subscription over the JDK HTTP client (RFC 8030). A gone
 * subscription (404, 410) is deleted; any other failure is logged by the subscription id and the HTTP
 * status only, never by its address, and is not retried.
 */
@Service
@ConditionalOnExpression(PushConfiguration.ENABLED)
class PushSender(
    properties: PushProperties,
    private val signer: VapidSigner,
    private val subscriptions: PushSubscriptionRepository,
    private val json: JsonMapper,
    private val clock: Clock,
) {
    private val log = LoggerFactory.getLogger(javaClass)
    private val http = client(properties.proxy)

    fun send(subscription: PushSubscription, message: PushMessage): SendResult {
        val status = post(subscription, json.writeValueAsBytes(message))
        if (status in Metadata.Push.GONE) {
            subscriptions.delete(subscription)
            return SendResult.GONE
        }
        if (status / HTTP_CLASS != SUCCESS_CLASS) {
            log.warn("Push to subscription {} failed with HTTP {}", subscription.id, status)
            return SendResult.FAILED
        }
        subscription.lastSentAt = clock.instant()
        subscriptions.save(subscription)
        return SendResult.SENT
    }

    /** The HTTP status, or 0 when the push service was not reached. */
    private fun post(subscription: PushSubscription, payload: ByteArray): Int {
        val body = WebPushCrypto.encrypt(payload, EcKeys.decode(subscription.p256dh), EcKeys.decode(subscription.auth))
        val request = HttpRequest.newBuilder(URI.create(subscription.endpoint))
            .timeout(Duration.ofSeconds(Metadata.Push.TIMEOUT_SECONDS))
            .header("TTL", Metadata.Push.TTL_SECONDS.toString())
            .header("Urgency", Metadata.Push.URGENCY)
            .header("Content-Encoding", "aes128gcm")
            .header("Content-Type", "application/octet-stream")
            .header("Authorization", signer.authorization(subscription.endpoint))
            .POST(HttpRequest.BodyPublishers.ofByteArray(body))
            .build()
        try {
            return http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode()
        } catch (e: IOException) {
            log.warn("Push to subscription {} failed: {}", subscription.id, e.javaClass.simpleName)
        } catch (e: InterruptedException) {
            Thread.currentThread().interrupt()
            log.warn("Push to subscription {} interrupted: {}", subscription.id, e.javaClass.simpleName)
        }
        return 0
    }

    private fun client(proxy: String): HttpClient {
        val builder = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(Metadata.Push.TIMEOUT_SECONDS))
            .followRedirects(HttpClient.Redirect.NEVER)
        if (proxy.isNotBlank()) {
            val host = proxy.substringBeforeLast(':')
            val port = proxy.substringAfterLast(':').toInt()
            builder.proxy(ProxySelector.of(InetSocketAddress(host, port)))
        }
        return builder.build()
    }

    private companion object {
        const val HTTP_CLASS = 100
        const val SUCCESS_CLASS = 2
    }
}
