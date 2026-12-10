package ru.lcdmaster.catalog

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import ru.lcdmaster.catalog.service.SpellingRules
import ru.lcdmaster.catalog.service.normalizeSpelling
import tools.jackson.databind.json.JsonMapper
import tools.jackson.module.kotlin.KotlinModule

/** Russian spellings of Latin words: the established ones and the letter rules (specs/catalog-admin). */
class SpellingRulesTest {
    private val rules = SpellingRules(JsonMapper.builder().addModule(KotlinModule.Builder().build()).build())

    @Test
    fun `words are runs of Latin letters of two and more`() {
        assertEquals(setOf("galaxy"), rules.words("Galaxy A55"))
        assertEquals(setOf("iphone", "pro", "max"), rules.words("iPhone 15 Pro Max"))
        assertEquals(setOf("sm"), rules.words("SM-A546"))
        assertEquals(emptySet<String>(), rules.words("13 \u043f\u0440\u043e"))
    }

    @Test
    fun `the rules spell a word nobody wrote down`() {
        assertTrue("\u0438\u043d\u0444\u0438\u043d\u0438\u043a\u0441" in rules.automatic("infinix"))
        assertTrue("\u0445\u043e\u0442" in rules.automatic("hot"))
        assertTrue("\u043d\u043e\u0442\u0438\u043d\u0433" in rules.transliterate("nothing"))
        assertEquals(listOf("\u0441\u0430\u043c\u0441\u0443\u043d\u0433"), rules.transliterate("samsung"))
        assertEquals(listOf("\u0433\u0430\u043b\u0430\u043a\u0441\u0438"), rules.transliterate("galaxy"))
        assertEquals(listOf("\u0442\u0435\u043a\u043d\u043e"), rules.transliterate("tecno"))
    }

    @Test
    fun `established spellings come first, then the rules, without repeats`() {
        val xiaomi = rules.automatic("xiaomi")
        assertEquals("\u0441\u044f\u043e\u043c\u0438", xiaomi.first())
        assertTrue(xiaomi.containsAll(listOf("\u0448\u0430\u043e\u043c\u0438", "\u043a\u0441\u0438\u043e\u043c\u0438")))
        assertEquals(xiaomi.distinct(), xiaomi)
        val tecno = listOf("\u0442\u0435\u0445\u043d\u043e", "\u0442\u0435\u043a\u043d\u043e")
        assertEquals(tecno, rules.automatic("tecno"))
    }

    @Test
    fun `an e at the start or after a vowel is spelled both ways, at most four spellings`() {
        assertEquals(listOf("\u0435\u043b\u0444", "\u044d\u043b\u0444"), rules.transliterate("elf"))
        assertTrue(rules.transliterate("eaeaeae").size <= Metadata.Search.RULE_VARIANTS_MAX)
    }

    @Test
    fun `a final e after a consonant is silent first, then read`() {
        assertEquals(listOf("\u0444\u043e\u043d", "\u0444\u043e\u043d\u0435"), rules.transliterate("phone"))
        val google = listOf("\u0433\u0443\u0433\u043b", "\u0433\u0443\u0433\u043b\u0435")
        assertEquals(google, rules.transliterate("google"))
    }

    @Test
    fun `spellings are compared in lowercase with the two e letters alike`() {
        assertEquals("\u0435\u043b\u043a\u0430", normalizeSpelling(" \u0401\u043b\u043a\u0430 "))
    }
}
