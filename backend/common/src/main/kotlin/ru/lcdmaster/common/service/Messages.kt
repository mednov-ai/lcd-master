package ru.lcdmaster.common.service

import java.util.Locale
import org.springframework.context.MessageSource
import org.springframework.stereotype.Component

/** Message provider: resolves message codes from messages.properties (Russian UI). */
@Component
class Messages(private val source: MessageSource) {
    fun get(code: String, vararg args: Any): String = source.getMessage(code, args, code, LOCALE) ?: code

    fun has(code: String): Boolean = source.getMessage(code, null, null, LOCALE) != null

    companion object {
        val LOCALE: Locale = Locale.forLanguageTag("ru-RU")
    }
}
