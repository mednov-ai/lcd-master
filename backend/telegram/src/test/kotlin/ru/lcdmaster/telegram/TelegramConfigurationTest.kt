package ru.lcdmaster.telegram

import java.time.Clock
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.boot.test.context.runner.ApplicationContextRunner
import ru.lcdmaster.telegram.config.TelegramConfiguration
import ru.lcdmaster.telegram.service.BotApi
import tools.jackson.databind.json.JsonMapper

class TelegramConfigurationTest {
    private val runner = ApplicationContextRunner()
        .withUserConfiguration(TelegramConfiguration::class.java)
        .withBean(JsonMapper::class.java, { JsonMapper.builder().build() })
        .withBean(Clock::class.java, { Clock.systemUTC() })

    @Test
    fun `without a token there is no bot and no sending pool`() {
        runner.withPropertyValues("lcd.telegram.bot-token=").run { context ->
            assertFalse(context.containsBean("botApi"))
            assertFalse(context.containsBean(Metadata.Async.EXECUTOR))
        }
    }

    @Test
    fun `with a token both exist`() {
        runner.withPropertyValues("lcd.telegram.bot-token=1:abc").run { context ->
            assertTrue(context.getBeansOfType(BotApi::class.java).size == 1)
            assertTrue(context.containsBean(Metadata.Async.EXECUTOR))
        }
    }
}
