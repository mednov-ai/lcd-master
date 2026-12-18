package ru.lcdmaster.identity.service

import java.time.Clock
import java.time.Duration
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.error.tooManyRequests
import ru.lcdmaster.identity.entity.AuthAttempt
import ru.lcdmaster.identity.repo.AuthAttemptRepository
import ru.lcdmaster.identity.Metadata

/**
 * Failed sign-ins: 10 per 15 minutes per username and per address. Stored in the DB to survive restarts.
 * A passkey names no username, so its failures count only per address (the same key as passwords).
 */
@Component
class LoginAttempts(private val attempts: AuthAttemptRepository, private val clock: Clock) {
    @Transactional(readOnly = true)
    fun check(username: String, address: String) = checkKeys(keys(username, address))

    @Transactional(readOnly = true)
    fun checkAddress(address: String) = checkKeys(listOf(addressKey(address)))

    /** Separate transaction: the attempt is stored even though sign-in fails. */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    fun failed(username: String, address: String) = saveKeys(keys(username, address))

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    fun failedAddress(address: String) = saveKeys(listOf(addressKey(address)))

    private fun checkKeys(keys: List<String>) {
        val after = clock.instant().minus(WINDOW)
        for (key in keys) {
            if (attempts.countByKeyAndAttemptedAtAfter(key, after) >= Metadata.Login.FAILED_LIMIT) {
                tooManyRequests(Metadata.Errors.TOO_MANY_ATTEMPTS)
            }
        }
    }

    private fun saveKeys(keys: List<String>) {
        val now = clock.instant()
        for (key in keys) {
            attempts.save(AuthAttempt(key, now))
        }
        attempts.deleteOlderThan(now.minus(Duration.ofDays(Metadata.Login.KEEP_DAYS)))
    }

    private fun keys(username: String, address: String) =
        listOf("user:${username.trim().lowercase()}", addressKey(address))

    private fun addressKey(address: String) = "ip:$address"

    private companion object {
        val WINDOW: Duration = Duration.ofMinutes(Metadata.Login.WINDOW_MINUTES)
    }
}
