package ru.lcdmaster.push.config

import java.time.Clock
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression
import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.scheduling.annotation.EnableAsync
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor
import ru.lcdmaster.push.Metadata
import ru.lcdmaster.push.service.VapidSigner
import tools.jackson.databind.json.JsonMapper

/**
 * Web push settings (LCD_PUSH_*). The VAPID keys come from the server environment, never from Git;
 * without them notifications are off and everything else works. [proxy] is an optional outgoing HTTP
 * proxy, "host:port". [hosts] and [plainHttp] are changed only by tests that stand in for a push service.
 */
@ConfigurationProperties("lcd.push")
data class PushProperties(
    val vapidPublicKey: String = "",
    val vapidPrivateKey: String = "",
    val subject: String = "",
    val proxy: String = "",
    val hosts: List<String> = Metadata.Push.HOSTS,
    val plainHttp: Boolean = false,
) {
    val enabled: Boolean get() = vapidPublicKey.isNotBlank() && vapidPrivateKey.isNotBlank() && subject.isNotBlank()
}

@Configuration
@EnableAsync
@EnableConfigurationProperties(PushProperties::class)
class PushConfiguration {
    /** Wrong keys stop the start: better than notifications that silently never arrive. */
    @Bean
    @ConditionalOnExpression(ENABLED)
    fun vapidSigner(properties: PushProperties, json: JsonMapper, clock: Clock) = VapidSigner(properties, json, clock)

    /** Sends after the commit; a full queue drops the notification (the request is still in the admin). */
    @Bean(Metadata.Async.EXECUTOR)
    @ConditionalOnExpression(ENABLED)
    fun pushExecutor(): ThreadPoolTaskExecutor {
        val executor = ThreadPoolTaskExecutor()
        executor.corePoolSize = Metadata.Async.THREADS
        executor.maxPoolSize = Metadata.Async.THREADS
        executor.queueCapacity = Metadata.Async.QUEUE
        executor.setThreadNamePrefix(Metadata.Async.THREAD_PREFIX)
        return executor
    }

    companion object {
        /** Notifications are on only with both keys and a subject. */
        const val ENABLED = "!'\${lcd.push.vapid-public-key:}'.isBlank()" +
            " and !'\${lcd.push.vapid-private-key:}'.isBlank()" +
            " and !'\${lcd.push.subject:}'.isBlank()"
    }
}
