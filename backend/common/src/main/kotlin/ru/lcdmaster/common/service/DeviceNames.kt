package ru.lcdmaster.common.service

import org.springframework.stereotype.Component
import ru.lcdmaster.common.Metadata

/** Device in a User-Agent, checked in this order: an iPad with desktop Safari says "Macintosh" and is a Mac. */
enum class Device(val token: String) {
    IPHONE("iPhone"),
    IPAD("iPad"),
    ANDROID("Android"),
    MAC("Macintosh"),
    WINDOWS("Windows"),
    LINUX("Linux"),
}

/** Browser in a User-Agent, checked in this order: Edge and Yandex also say "Chrome", Chrome also says "Safari". */
enum class Browser(val tokens: List<String>) {
    YANDEX(listOf("YaBrowser/")),
    EDGE(listOf("Edg/", "EdgA/", "EdgiOS/")),
    FIREFOX(listOf("Firefox/", "FxiOS/")),
    CHROME(listOf("Chrome/", "CriOS/")),
    SAFARI(listOf("Safari/")),
}

/**
 * "Mac · Safari", "iPhone · Chrome" from a User-Agent: names of passkeys and of devices that get push
 * notifications. The User-Agent is only read here and never logged.
 */
@Component
class DeviceNames(private val messages: Messages) {
    /** Device and browser, one of them when the other is unknown, or null when neither is. */
    fun name(userAgent: String?): String? {
        if (userAgent.isNullOrBlank()) return null
        val device = Device.entries.firstOrNull { userAgent.contains(it.token) }
        val browser = Browser.entries.firstOrNull { browser -> browser.tokens.any { userAgent.contains(it) } }
        if (device == null && browser == null) return null
        val deviceName = if (device == null) null else messages.get(Metadata.Devices.DEVICE_PREFIX + device.name)
        val browserName = if (browser == null) null else messages.get(Metadata.Devices.BROWSER_PREFIX + browser.name)
        if (deviceName == null) return browserName
        if (browserName == null) return deviceName
        return messages.get(Metadata.Devices.DEVICE_BROWSER, deviceName, browserName)
    }
}
