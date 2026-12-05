package ru.lcdmaster.identity.service

/** Message codes of the identity module (texts in messages.properties). */
object AuthCodes {
    const val BAD_CREDENTIALS = "auth.bad-credentials"
    const val TOO_MANY_ATTEMPTS = "auth.too-many-attempts"
    const val PASSKEY_NOT_PENDING = "auth.passkey.not-pending"
    const val PASSKEY_FAILED = "auth.passkey.failed"
    const val PASSKEY_FOREIGN = "auth.passkey.foreign"
    const val PASSKEY_ADD_FAILED = "auth.passkey.add-failed"
    const val PASSKEY_NOT_FOUND = "auth.passkey.not-found"
    const val PASSKEY_PASSWORD_REQUIRED = "auth.passkey.password-required"
    const val PASSWORD_CURRENT_WRONG = "auth.password.current-wrong"
    const val PASSWORD_SAME = "auth.password.same"
}
