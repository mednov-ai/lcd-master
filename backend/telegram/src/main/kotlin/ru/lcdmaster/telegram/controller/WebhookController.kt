package ru.lcdmaster.telegram.controller

import java.security.MessageDigest
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestHeader
import org.springframework.web.bind.annotation.RestController
import ru.lcdmaster.common.error.forbidden
import ru.lcdmaster.telegram.Metadata
import ru.lcdmaster.telegram.config.TelegramConfiguration
import ru.lcdmaster.telegram.config.TelegramProperties
import ru.lcdmaster.telegram.service.BotService
import tools.jackson.databind.JsonNode

/** Updates from Telegram. The secret header proves the sender; there is no session and no CSRF here. */
@RestController
@ConditionalOnExpression(TelegramConfiguration.ENABLED)
class WebhookController(private val bot: BotService, private val properties: TelegramProperties) {
    @PostMapping(Metadata.Api.WEBHOOK_PATH)
    fun update(
        @RequestHeader(Metadata.Api.SECRET_HEADER, required = false) secret: String?,
        @RequestBody update: JsonNode,
    ): ResponseEntity<Unit> {
        val expected = properties.webhookSecret
        val given = secret ?: ""
        if (expected.isBlank() || !MessageDigest.isEqual(expected.toByteArray(), given.toByteArray())) {
            forbidden(Metadata.Errors.WEBHOOK_FORBIDDEN)
        }
        bot.handle(update)
        return ResponseEntity.ok().build()
    }
}
