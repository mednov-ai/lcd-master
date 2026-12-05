package ru.lcdmaster.controller

import org.springframework.beans.factory.annotation.Value
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

/**
 * Public settings the page needs at runtime. The maps key is public by design and limited by referer at Yandex.
 * [telegramBot] is the bot username for "Open in Telegram"; null hides the button.
 */
data class SiteConfig(val yandexMapsKey: String?, val telegramBot: String?)

@RestController
@RequestMapping("/api/v1/site-config")
class SiteConfigController(
    @Value("\${lcd.site.yandex-maps-key:}") private val mapsKey: String,
    @Value("\${lcd.telegram.bot-username:}") private val botUsername: String,
) {
    @GetMapping
    fun config() = SiteConfig(mapsKey.ifBlank { null }, botUsername.ifBlank { null })
}
