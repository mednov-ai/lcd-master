package ru.lcdmaster.telegram

import java.time.Clock
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.boot.test.context.runner.ApplicationContextRunner
import ru.lcdmaster.telegram.config.TelegramConfiguration
import ru.lcdmaster.telegram.service.BotApi
import ru.lcdmaster.telegram.service.InitDataVerifier
import tools.jackson.databind.json.JsonMapper

class TelegramConfigurationTest {
    private val runner = ApplicationContextRunner()
        .withUserConfiguration(TelegramConfiguration::class.java)
        .withBean(JsonMapper::class.java, { JsonMapper.builder().build() })
        .withBean(Clock::class.java, { Clock.systemUTC() })

    @Test
    fun `without a token there is no bot and no mini-app sign-in`() {
        runner.withPropertyValues("lcd.telegram.bot-token=").run { context ->
            assertFalse(context.containsBean("botApi"))
            assertTrue(context.getBeansOfType(InitDataVerifier::class.java).isEmpty())
        }
    }

    @Test
    fun `with a token both exist`() {
        runner.withPropertyValues("lcd.telegram.bot-token=1:abc").run { context ->
            assertTrue(context.getBeansOfType(BotApi::class.java).size == 1)
            assertTrue(context.getBeansOfType(InitDataVerifier::class.java).size == 1)
        }
    }
}
