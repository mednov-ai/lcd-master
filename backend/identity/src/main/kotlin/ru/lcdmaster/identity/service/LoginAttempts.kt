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

/** Failed sign-ins: 10 per 15 minutes per username and per address. Stored in the DB to survive restarts. */
@Component
class LoginAttempts(private val attempts: AuthAttemptRepository, private val clock: Clock) {
    @Transactional(readOnly = true)
    fun check(username: String, address: String) {
        val after = clock.instant().minus(WINDOW)
        for (key in keys(username, address)) {
            if (attempts.countByKeyAndAttemptedAtAfter(key, after) >= Metadata.Login.FAILED_LIMIT) {
                tooManyRequests(Metadata.Errors.TOO_MANY_ATTEMPTS)
            }
        }
    }

    /** Separate transaction: the attempt is stored even though sign-in fails. */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    fun failed(username: String, address: String) {
        val now = clock.instant()
        for (key in keys(username, address)) {
            attempts.save(AuthAttempt(key, now))
        }
        attempts.deleteOlderThan(now.minus(Duration.ofDays(Metadata.Login.KEEP_DAYS)))
    }

    private fun keys(username: String, address: String) = listOf("user:${username.trim().lowercase()}", "ip:$address")

    private companion object {
        val WINDOW: Duration = Duration.ofMinutes(Metadata.Login.WINDOW_MINUTES)
    }
}
