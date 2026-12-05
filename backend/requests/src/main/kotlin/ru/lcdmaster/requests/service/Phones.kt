package ru.lcdmaster.requests.service

import ru.lcdmaster.requests.Metadata

/** Russian phone number as +7XXXXXXXXXX, or null when invalid. */
fun normalizeRussianPhone(raw: String): String? {
    if (!raw.all { it.isDigit() || it in Metadata.Phone.ALLOWED_CHARS }) return null
    val local = localDigits(raw) ?: return null
    return if (local[0] in Metadata.Phone.FIRST_DIGITS) "+7$local" else null
}

/** Ten digits of the number without the country code, or null. */
private fun localDigits(raw: String): String? {
    val digits = raw.filter { it.isDigit() }
    if (digits.length == Metadata.Phone.FULL_LENGTH && (digits[0] == '7' || digits[0] == '8')) return digits.drop(1)
    if (digits.length == Metadata.Phone.LOCAL_LENGTH && !raw.trim().startsWith('+')) return digits
    return null
}
