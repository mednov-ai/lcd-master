package ru.lcdmaster.common

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import org.springframework.context.support.StaticMessageSource
import ru.lcdmaster.common.service.Browser
import ru.lcdmaster.common.service.Device
import ru.lcdmaster.common.service.DeviceNames
import ru.lcdmaster.common.service.Messages

class DeviceNamesTest {
    private val source = StaticMessageSource().apply {
        addMessage(Metadata.Devices.DEVICE_BROWSER, Messages.LOCALE, "{0} · {1}")
        for (device in Device.entries) {
            addMessage(Metadata.Devices.DEVICE_PREFIX + device.name, Messages.LOCALE, device.name.lowercase())
        }
        for (browser in Browser.entries) {
            addMessage(Metadata.Devices.BROWSER_PREFIX + browser.name, Messages.LOCALE, browser.name.lowercase())
        }
    }
    private val names = DeviceNames(Messages(source))

    @ParameterizedTest(name = "{0}")
    @CsvSource(
        delimiter = '|',
        value = [
            "(Macintosh; Intel Mac OS X 10_15_7) Version/18.1 Safari/605.1.15|mac · safari",
            "(iPhone; CPU iPhone OS 18_1 like Mac OS X) Mobile/15E148|iphone",
            "(Linux; Android 14; SM-S918B) Chrome/131.0 Mobile Safari/537.36|android · chrome",
            "Chrome/131.0|chrome",
        ],
    )
    fun `device and browser from the User-Agent`(userAgent: String, expected: String) {
        assertEquals(expected, names.name(userAgent))
    }

    @Test
    fun `nothing known gives null`() {
        assertNull(names.name("curl/8.0"))
        assertNull(names.name(null))
        assertNull(names.name(" "))
    }
}
