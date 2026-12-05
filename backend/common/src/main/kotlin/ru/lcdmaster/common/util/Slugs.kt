package ru.lcdmaster.common.util

/** URL slug of a model: "Galaxy A55 5G" -> "galaxy-a55-5g". Cyrillic is transliterated. */
fun slugify(text: String): String =
    text.lowercase()
        .map { c -> CYRILLIC_TO_LATIN[c] ?: c.toString() }
        .joinToString("")
        .replace("+", " plus")
        .replace(Regex("[^a-z0-9]+"), "-")
        .trim('-')

// Lowercase Cyrillic letters U+0430..U+044F in alphabetical order, then U+0451 (yo).
private val LATIN = listOf(
    "a", "b", "v", "g", "d", "e", "zh", "z", "i", "y", "k", "l", "m", "n", "o", "p",
    "r", "s", "t", "u", "f", "h", "c", "ch", "sh", "sch", "", "y", "", "e", "yu", "ya",
)

private val CYRILLIC_TO_LATIN: Map<Char, String> =
    LATIN.mapIndexed { i, latin -> (0x0430 + i).toChar() to latin }.toMap() + ('\u0451' to "e")
