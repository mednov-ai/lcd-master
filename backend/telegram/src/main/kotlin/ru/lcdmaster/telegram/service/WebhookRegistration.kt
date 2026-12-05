package ru.lcdmaster.telegram.service

import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.boot.ApplicationArguments
import org.springframework.boot.ApplicationRunner
import org.springframework.boot.SpringApplication
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.context.ConfigurableApplicationContext
import org.springframework.stereotype.Component
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.telegram.Metadata
import ru.lcdmaster.telegram.config.TelegramConfiguration
import ru.lcdmaster.telegram.config.TelegramProperties

/**
 * Deployment step, not done on every start (design.md):
 * `java -jar lcd.jar --spring.main.web-application-type=none --lcd.telegram.webhook=register` sets the webhook
 * and the menu button; `--lcd.telegram.webhook=delete` removes the webhook for a rollback.
 */
@Component
@ConditionalOnProperty("lcd.telegram.webhook")
@ConditionalOnExpression(TelegramConfiguration.ENABLED)
class WebhookRegistration(
    private val bot: BotApi,
    private val properties: TelegramProperties,
    private val messages: Messages,
    private val context: ConfigurableApplicationContext,
    @Value("\${lcd.site.public-url:}") private val publicUrl: String,
) : ApplicationRunner {
    private val log = LoggerFactory.getLogger(javaClass)

    override fun run(args: ApplicationArguments) {
        val action = context.environment.getProperty("lcd.telegram.webhook")
        val ok = when (action) {
            "register" -> register()
            "delete" -> bot.deleteWebhook()
            else -> false
        }
        log.info("Telegram webhook {}: {}", action, if (ok) "done" else "FAILED")
        System.exit(SpringApplication.exit(context, { if (ok) 0 else 1 }))
    }

    private fun register(): Boolean {
        val site = publicUrl.trimEnd('/')
        if (site.isBlank() || properties.webhookSecret.isBlank()) {
            log.warn("Telegram webhook needs LCD_PUBLIC_URL and LCD_TELEGRAM_WEBHOOK_SECRET")
            return false
        }
        val hook = bot.setWebhook(site + Metadata.Api.WEBHOOK_PATH, properties.webhookSecret)
        val menu = bot.setMenuButton(messages.get(Metadata.Texts.MENU_BUTTON), site + Metadata.Api.MINI_APP_PATH)
        return hook && menu
    }
}
