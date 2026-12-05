package ru.lcdmaster.requests.service

/** Russian phone number as +7XXXXXXXXXX, or null when invalid. */
fun normalizeRussianPhone(raw: String): String? {
    if (raw.any { !it.isDigit() && it !in " +-()" }) return null
    val digits = raw.filter { it.isDigit() }
    return when {
        digits.length == 11 && (digits[0] == '7' || digits[0] == '8') -> "+7" + digits.drop(1)
        digits.length == 10 && raw.trim().firstOrNull() != '+' -> "+7$digits"
        else -> null
    }?.takeIf { it[2] in "3489" }
}
