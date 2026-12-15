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
import tools.jackson.databind.JsonNode
import tools.jackson.databind.json.JsonMapper

/** Answer of a Bot API call: [ok] when Telegram said so, [status] 0 when it was not reached. */
class BotResult(val ok: Boolean, val status: Int, val result: JsonNode?) {
    /** The user blocked the bot: there is no point writing to this chat again. */
    val blocked: Boolean get() = status == Metadata.Api.FORBIDDEN

    val messageId: Long?
        get() {
            val id = result?.path("message_id")
            if (id == null || !id.isIntegralNumber) return null
            return id.asLong()
        }
}

/**
 * The few Bot API methods the bot needs, over the JDK HTTP client (design.md: no bot library).
 * The token is part of the URL, so neither URLs, texts nor answers are ever logged.
 */
class BotApi(private val properties: TelegramProperties, private val json: JsonMapper) {
    private val log = LoggerFactory.getLogger(javaClass)
    private val http = client(properties.proxy)

    /** Plain text without link previews: a tracking link must not unfold into a card. */
    fun sendMessage(chatId: Long, text: String, markup: Map<String, Any>? = null): BotResult {
        val body = mutableMapOf("chat_id" to chatId, "text" to text, "link_preview_options" to NO_PREVIEW)
        if (markup != null) body["reply_markup"] = markup
        return call("sendMessage", body)
    }

    fun editMessageText(chatId: Long, messageId: Long, text: String, markup: Map<String, Any>): BotResult = call(
        "editMessageText",
        mapOf(
            "chat_id" to chatId, "message_id" to messageId, "text" to text, "reply_markup" to markup,
            "link_preview_options" to NO_PREVIEW,
        ),
    )

    /** Stops the spinner on the pressed button; [text] shows as a short notice. */
    fun answerCallbackQuery(callbackId: String, text: String): BotResult =
        call("answerCallbackQuery", mapOf("callback_query_id" to callbackId, "text" to text))

    /** Updates come to [url] with [secret] in the header: messages and button presses. */
    fun setWebhook(url: String, secret: String): Boolean = call(
        "setWebhook",
        mapOf(
            "url" to url, "secret_token" to secret,
            "allowed_updates" to listOf(Metadata.Api.UPDATE_MESSAGE, Metadata.Api.UPDATE_CALLBACK),
        ),
    ).ok

    fun deleteWebhook(): Boolean = call("deleteWebhook", emptyMap()).ok

    /** The standard menu button: the mini app it used to open is gone. */
    fun resetMenuButton(): Boolean = call("setChatMenuButton", mapOf("menu_button" to mapOf("type" to "default"))).ok

    /** A failure is logged by the method and its kind only. */
    fun call(method: String, body: Map<String, Any>): BotResult {
        val uri = URI.create("${properties.apiUrl}/bot${properties.botToken}/$method")
        val request = HttpRequest.newBuilder(uri)
            .timeout(Duration.ofSeconds(Metadata.Api.TIMEOUT_SECONDS))
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)))
            .build()
        var result = BotResult(false, 0, null)
        try {
            val response = http.send(request, HttpResponse.BodyHandlers.ofString())
            result = parse(response.statusCode(), response.body())
            if (!result.ok) log.warn("Telegram {} failed with HTTP {}", method, response.statusCode())
        } catch (e: IOException) {
            log.warn("Telegram {} failed: {}", method, e.javaClass.simpleName)
        } catch (e: InterruptedException) {
            Thread.currentThread().interrupt()
            log.warn("Telegram {} interrupted: {}", method, e.javaClass.simpleName)
        }
        return result
    }

    private fun parse(status: Int, body: String): BotResult {
        if (status != Metadata.Api.HTTP_OK) return BotResult(false, status, null)
        val tree = json.readTree(body)
        return BotResult(tree.path("ok").asBoolean(false), status, tree.path("result"))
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
        val NO_PREVIEW = mapOf("is_disabled" to true)
    }
}
