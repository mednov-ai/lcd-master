package ru.lcdmaster.identity.repo

import java.time.Instant
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import ru.lcdmaster.identity.entity.Account
import ru.lcdmaster.identity.entity.AuthAttempt
import ru.lcdmaster.identity.entity.WebAuthnCredentialRow
import ru.lcdmaster.identity.entity.WebAuthnUserRow

interface AccountRepository : JpaRepository<Account, Long> {
    fun findByUsernameIgnoreCase(username: String): Account?

    fun existsByUsernameIgnoreCase(username: String): Boolean
}

interface WebAuthnUserRowRepository : JpaRepository<WebAuthnUserRow, String> {
    fun findByName(name: String): WebAuthnUserRow?
}

interface WebAuthnCredentialRowRepository : JpaRepository<WebAuthnCredentialRow, String> {
    fun findAllByUserEntityUserIdOrderByCreatedAsc(userId: String): List<WebAuthnCredentialRow>

    fun countByUserEntityUserId(userId: String): Long
}

interface AuthAttemptRepository : JpaRepository<AuthAttempt, Long> {
    fun countByKeyAndAttemptedAtAfter(key: String, after: Instant): Long

    @Modifying
    @Query("delete from AuthAttempt a where a.attemptedAt < :before")
    fun deleteOlderThan(before: Instant): Int

    @Modifying
    @Query("delete from AuthAttempt a where a.key = :key")
    fun deleteByKey(key: String): Int
}
