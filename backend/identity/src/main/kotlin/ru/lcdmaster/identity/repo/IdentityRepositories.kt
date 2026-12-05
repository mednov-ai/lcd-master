package ru.lcdmaster.identity.repo

import jakarta.persistence.LockModeType
import java.time.Instant
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Lock
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.identity.entity.Account
import ru.lcdmaster.identity.entity.AuthAttempt
import ru.lcdmaster.identity.entity.WebAuthnCredentialRow
import ru.lcdmaster.identity.entity.WebAuthnUserRow
import java.util.UUID

interface AccountRepository : JpaRepository<Account, UUID> {
    fun findByUsernameIgnoreCase(username: String): Account?

    fun existsByUsernameIgnoreCase(username: String): Boolean

    fun findAllByOrderByEnabledDescFullNameAsc(): List<Account>

    /** Active accounts with [role], locked until the end of the transaction (last administrator check). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from Account a where a.enabled = true and :role member of a.roles")
    fun lockActiveWithRole(role: StaffRole): List<Account>
}

interface WebAuthnUserRowRepository : JpaRepository<WebAuthnUserRow, String> {
    fun findByName(name: String): WebAuthnUserRow?
}

interface WebAuthnCredentialRowRepository : JpaRepository<WebAuthnCredentialRow, String> {
    fun findAllByUserEntityUserIdOrderByCreatedAsc(userId: String): List<WebAuthnCredentialRow>

    fun countByUserEntityUserId(userId: String): Long
}

interface AuthAttemptRepository : JpaRepository<AuthAttempt, UUID> {
    fun countByKeyAndAttemptedAtAfter(key: String, after: Instant): Long

    @Modifying
    @Query("delete from AuthAttempt a where a.attemptedAt < :before")
    fun deleteOlderThan(before: Instant): Int

    @Modifying
    @Query("delete from AuthAttempt a where a.key = :key")
    fun deleteByKey(key: String): Int
}
