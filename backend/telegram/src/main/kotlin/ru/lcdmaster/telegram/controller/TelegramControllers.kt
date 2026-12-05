package ru.lcdmaster.telegram.controller

import java.security.MessageDigest
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestHeader
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import ru.lcdmaster.common.contract.TelegramClient
import ru.lcdmaster.common.error.forbidden
import ru.lcdmaster.telegram.Metadata
import ru.lcdmaster.telegram.config.TelegramConfiguration
import ru.lcdmaster.telegram.config.TelegramProperties
import ru.lcdmaster.telegram.service.BotService
import ru.lcdmaster.telegram.service.TelegramUsers
import tools.jackson.databind.JsonNode
import ru.lcdmaster.common.Metadata as CommonMetadata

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

/** The mini-app user himself: his confirmed phone and unlinking it. */
@RestController
@RequestMapping("/api/v1/tg/me")
class TgMeController(private val users: TelegramUsers) {
    @GetMapping
    @PreAuthorize(CommonMetadata.Access.TG_CLIENT)
    fun me(@AuthenticationPrincipal client: TelegramClient) = users.me(client.userId)

    @DeleteMapping("/phone")
    @PreAuthorize(CommonMetadata.Access.TG_CLIENT)
    fun unlink(@AuthenticationPrincipal client: TelegramClient) = users.unlinkPhone(client.userId)
}
