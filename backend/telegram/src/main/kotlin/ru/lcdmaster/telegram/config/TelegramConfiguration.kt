package ru.lcdmaster.telegram.config

import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression
import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.scheduling.annotation.EnableAsync
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor
import ru.lcdmaster.telegram.Metadata
import ru.lcdmaster.telegram.service.BotApi
import tools.jackson.databind.json.JsonMapper

/**
 * Bot settings (LCD_TELEGRAM_*). The token, the webhook secret and the proxy come from the server
 * environment, never from Git. [proxy] is an optional outgoing HTTP proxy, "host:port".
 * Repair requests go to employees who linked their Telegram in the admin (link-staff-telegram).
 */
@ConfigurationProperties("lcd.telegram")
data class TelegramProperties(
    val botToken: String = "",
    val botUsername: String = "",
    val webhookSecret: String = "",
    val proxy: String = "",
    val apiUrl: String = Metadata.Api.DEFAULT_URL,
)

/** The bot exists only with a token: without it the module stays silent and listens to nothing. */
@Configuration
@EnableAsync
@EnableConfigurationProperties(TelegramProperties::class)
class TelegramConfiguration {
    @Bean
    @ConditionalOnExpression(ENABLED)
    fun botApi(properties: TelegramProperties, json: JsonMapper) = BotApi(properties, json)

    /** Sends after the commit; a full queue drops the message (the status is still on the tracking page). */
    @Bean(Metadata.Async.EXECUTOR)
    @ConditionalOnExpression(ENABLED)
    fun telegramExecutor(): ThreadPoolTaskExecutor {
        val executor = ThreadPoolTaskExecutor()
        executor.corePoolSize = Metadata.Async.THREADS
        executor.maxPoolSize = Metadata.Async.THREADS
        executor.queueCapacity = Metadata.Async.QUEUE
        executor.setThreadNamePrefix(Metadata.Async.THREAD_PREFIX)
        return executor
    }

    companion object {
        const val ENABLED = "!'\${lcd.telegram.bot-token:}'.isBlank()"
    }
}
