package ru.lcdmaster.controller

import org.springframework.beans.factory.annotation.Value
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

/** Public settings the page needs at runtime. The maps key is public by design and limited by referer at Yandex. */
data class SiteConfig(val yandexMapsKey: String?)

@RestController
@RequestMapping("/api/v1/site-config")
class SiteConfigController(@Value("\${lcd.site.yandex-maps-key:}") private val mapsKey: String) {
    @GetMapping
    fun config() = SiteConfig(mapsKey.ifBlank { null })
}
