package ru.lcdmaster.telegram.service

import java.io.IOException
import java.net.InetSocketAddress
import java.net.ProxySelector
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.time.Duration
import org.slf4j.LoggerFactory
import ru.lcdmaster.telegram.Metadata
import ru.lcdmaster.telegram.config.TelegramProperties
import tools.jackson.databind.json.JsonMapper

/**
 * The few Bot API methods the bot needs, over the JDK HTTP client (design.md: no bot library).
 * The token is part of the URL, so neither URLs nor answers are ever logged.
 */
class BotApi(private val properties: TelegramProperties, private val json: JsonMapper) {
    private val log = LoggerFactory.getLogger(javaClass)
    private val http = client(properties.proxy)

    fun sendMessage(chatId: Long, text: String, markup: Map<String, Any>? = null): Boolean {
        val body = mutableMapOf<String, Any>("chat_id" to chatId, "text" to text)
        if (markup != null) body["reply_markup"] = markup
        return call("sendMessage", body)
    }

    /** Updates come to [url] with [secret] in the header; only messages are asked for. */
    fun setWebhook(url: String, secret: String): Boolean = call(
        "setWebhook",
        mapOf("url" to url, "secret_token" to secret, "allowed_updates" to listOf(Metadata.Api.UPDATE_TYPE)),
    )

    fun deleteWebhook(): Boolean = call("deleteWebhook", emptyMap())

    /** The menu button of every chat with the bot opens the mini app. */
    fun setMenuButton(text: String, appUrl: String): Boolean = call(
        "setChatMenuButton",
        mapOf("menu_button" to mapOf("type" to "web_app", "text" to text, "web_app" to mapOf("url" to appUrl))),
    )

    /** True when Telegram answered "ok"; a failure is logged by its kind only. */
    fun call(method: String, body: Map<String, Any>): Boolean {
        val uri = URI.create("${properties.apiUrl}/bot${properties.botToken}/$method")
        val request = HttpRequest.newBuilder(uri)
            .timeout(Duration.ofSeconds(Metadata.Api.TIMEOUT_SECONDS))
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)))
            .build()
        var ok = false
        try {
            val response = http.send(request, HttpResponse.BodyHandlers.ofString())
            ok = response.statusCode() == HTTP_OK && json.readTree(response.body()).path("ok").asBoolean(false)
            if (!ok) log.warn("Telegram {} failed with HTTP {}", method, response.statusCode())
        } catch (e: IOException) {
            log.warn("Telegram {} failed: {}", method, e.javaClass.simpleName)
        } catch (e: InterruptedException) {
            Thread.currentThread().interrupt()
            log.warn("Telegram {} interrupted: {}", method, e.javaClass.simpleName)
        }
        return ok
    }

    private fun client(proxy: String): HttpClient {
        val builder = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(Metadata.Api.TIMEOUT_SECONDS))
            .followRedirects(HttpClient.Redirect.NEVER)
        if (proxy.isNotBlank()) {
            val host = proxy.substringBeforeLast(':')
            val port = proxy.substringAfterLast(':').toInt()
            builder.proxy(ProxySelector.of(InetSocketAddress(host, port)))
        }
        return builder.build()
    }

    private companion object {
        const val HTTP_OK = 200
    }
}
