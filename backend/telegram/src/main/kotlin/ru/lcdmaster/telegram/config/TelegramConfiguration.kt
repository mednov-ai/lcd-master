package ru.lcdmaster.telegram.config

import java.time.Clock
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression
import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import ru.lcdmaster.telegram.Metadata
import ru.lcdmaster.telegram.service.BotApi
import ru.lcdmaster.telegram.service.InitDataVerifier
import tools.jackson.databind.json.JsonMapper

/**
 * Bot settings (LCD_TELEGRAM_*). The token, the webhook secret and the proxy come from the server
 * environment, never from Git. [proxy] is an optional outgoing HTTP proxy, "host:port".
 */
@ConfigurationProperties("lcd.telegram")
data class TelegramProperties(
    val botToken: String = "",
    val botUsername: String = "",
    val webhookSecret: String = "",
    val proxy: String = "",
    val apiUrl: String = Metadata.Api.DEFAULT_URL,
)

/** The bot and the mini-app sign-in exist only with a token: without it the module stays silent. */
@Configuration
@EnableConfigurationProperties(TelegramProperties::class)
class TelegramConfiguration {
    @Bean
    @ConditionalOnExpression(ENABLED)
    fun botApi(properties: TelegramProperties, json: JsonMapper) = BotApi(properties, json)

    @Bean
    @ConditionalOnExpression(ENABLED)
    fun initDataVerifier(properties: TelegramProperties, json: JsonMapper, clock: Clock) =
        InitDataVerifier(properties.botToken, json, clock)

    companion object {
        const val ENABLED = "!'\${lcd.telegram.bot-token:}'.isBlank()"
    }
}
