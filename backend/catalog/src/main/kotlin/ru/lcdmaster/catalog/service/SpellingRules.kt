package ru.lcdmaster.catalog.service

import org.springframework.core.io.ClassPathResource
import org.springframework.stereotype.Component
import ru.lcdmaster.catalog.Metadata
import tools.jackson.core.type.TypeReference
import tools.jackson.databind.json.JsonMapper

/** Letter rules of the transliteration, read from [Metadata.Search.RULES]: Russian letters live there, not in code. */
data class TranslitRules(
    /** Two Latin letters read as one sound: "sh", "ch". */
    val pairs: Map<String, String>,
    val letters: Map<String, String>,
    /** "c" before one of [softBefore] reads as this letter ("ce" of "Mercedes"). */
    val softC: String,
    val softBefore: String,
    /** "y" at the start of a word before a vowel ("yota"). */
    val yBeforeVowel: String,
    /** The second spelling of "e" at the start of a word and after a vowel. */
    val eAlternative: String,
    val vowels: String,
    /** A final "e" after a consonant is often silent ("phone"): this spelling comes first, the read one second. */
    val silentFinalE: String,
)

/** Letters a rule reads at one place of a word: how many it takes and what they may become. */
private class Step(val length: Int, val options: List<String>)

private const val LOWER_E = '\u0435'
private const val LOWER_YO = '\u0451'

/** Russian text compared as the site compares it: lowercase, the two e letters alike. */
fun normalizeSpelling(text: String): String = text.trim().lowercase().replace(LOWER_YO, LOWER_E)

/**
 * Russian spellings of Latin words for the search (specs/catalog-admin): the established ones of
 * [Metadata.Search.KNOWN] first, then the ones of the letter rules.
 */
@Component
class SpellingRules(json: JsonMapper) {
    private val known: Map<String, List<String>> = loadKnown(json)
    private val rules: TranslitRules = loadRules(json)
    private val wordPattern = Regex(Metadata.Search.WORD_PATTERN)

    /** Latin words of [name] in lowercase: "Galaxy A55" gives "galaxy". */
    fun words(name: String): Set<String> {
        val words = linkedSetOf<String>()
        for (match in wordPattern.findAll(name.lowercase())) {
            val word = match.value
            if (word.length in Metadata.Search.WORD_MIN..Metadata.Search.WORD_MAX) words.add(word)
        }
        return words
    }

    /** Spellings of [word] made without the administrator; never empty for a word of Latin letters. */
    fun automatic(word: String): List<String> {
        val spellings = linkedSetOf<String>()
        for (spelling in known[word].orEmpty()) spellings.add(normalizeSpelling(spelling))
        for (spelling in transliterate(word)) spellings.add(normalizeSpelling(spelling))
        spellings.remove("")
        return spellings.take(Metadata.Search.SPELLINGS_MAX)
    }

    /** The letter rules alone, at most [Metadata.Search.RULE_VARIANTS_MAX] spellings. */
    fun transliterate(word: String): List<String> {
        var variants = listOf("")
        var at = 0
        while (at < word.length) {
            val step = step(word, at)
            variants = combine(variants, step.options)
            at += step.length
        }
        return variants
    }

    private fun step(word: String, at: Int): Step {
        val pair = if (at + 1 < word.length) rules.pairs[word.substring(at, at + 2)] else null
        if (pair != null) return Step(2, listOf(pair))
        return Step(1, letterOptions(word, at))
    }

    /** What the letter at [at] may become: a soft "c", a starting "y" before a vowel, an open or a final "e". */
    private fun letterOptions(word: String, at: Int): List<String> {
        val letter = word[at]
        val next = word.getOrNull(at + 1)
        val plain = rules.letters[letter.toString()] ?: ""
        val softC = letter == 'c' && next != null && next in rules.softBefore
        val startingY = letter == 'y' && at == 0 && next != null && next in rules.vowels
        return when {
            softC -> listOf(rules.softC)
            startingY -> listOf(rules.yBeforeVowel)
            letter == 'e' -> eOptions(word, at, plain)
            else -> listOf(plain)
        }
    }

    /** An "e" at the start or after a vowel may be read both ways; a final one after a consonant may be silent. */
    private fun eOptions(word: String, at: Int, plain: String): List<String> {
        val afterVowel = at > 0 && word[at - 1] in rules.vowels
        if (at == 0 || afterVowel) return listOf(plain, rules.eAlternative)
        if (at == word.length - 1) return listOf(rules.silentFinalE, plain)
        return listOf(plain)
    }

    private fun combine(variants: List<String>, options: List<String>): List<String> {
        val result = mutableListOf<String>()
        for (variant in variants) {
            for (option in options) {
                if (result.size < Metadata.Search.RULE_VARIANTS_MAX) result.add(variant + option)
            }
        }
        return result
    }

    private companion object {
        fun loadKnown(json: JsonMapper): Map<String, List<String>> {
            val type = object : TypeReference<Map<String, List<String>>>() {}
            return ClassPathResource(Metadata.Search.KNOWN).inputStream.use { json.readValue(it, type) }
        }

        fun loadRules(json: JsonMapper): TranslitRules =
            ClassPathResource(Metadata.Search.RULES).inputStream.use { json.readValue(it, TranslitRules::class.java) }
    }
}
