package ru.lcdmaster.identity.service

import java.time.Clock
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.contract.StaffDirectory
import ru.lcdmaster.common.contract.StaffMember
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.common.error.fieldError
import ru.lcdmaster.common.error.notFound
import ru.lcdmaster.common.error.stale
import ru.lcdmaster.identity.Metadata
import ru.lcdmaster.identity.dto.StaffCreate
import ru.lcdmaster.identity.dto.StaffUpdate
import ru.lcdmaster.identity.dto.StaffView
import ru.lcdmaster.identity.entity.Account
import ru.lcdmaster.identity.repo.AccountRepository
import java.util.UUID

/**
 * Employees and their roles, managed by an administrator (specs/staff-roles).
 * A role change, disabling or a new temporary password ends the employee's sessions,
 * because roles are stored in the session at sign-in.
 */
@Service
@Transactional
class StaffService(
    private val accounts: AccountRepository,
    private val encoder: PasswordEncoder,
    private val sessions: StaffSessions,
    private val clock: Clock,
) : StaffDirectory {

    @Transactional(readOnly = true)
    fun list(): List<StaffView> = accounts.findAllByOrderByEnabledDescFullNameAsc().map { it.view() }

    fun create(input: StaffCreate): StaffView {
        val username = input.username.trim()
        if (accounts.existsByUsernameIgnoreCase(username)) {
            fieldError("username", Metadata.Errors.STAFF_DUPLICATE, username)
        }
        val now = clock.instant()
        val account = Account(username, encoder.encode(input.temporaryPassword)!!, now, now)
        account.fullName = input.name.trim()
        account.mustChangePassword = true
        account.roles = input.roles!!.toMutableSet()
        return accounts.save(account).view()
    }

    fun update(id: UUID, input: StaffUpdate): StaffView {
        val account = account(id)
        if (input.version != null && input.version != account.version) stale()
        val roles = input.roles!!
        val enabled = input.enabled!!
        checkLastAdmin(account, roles, enabled)
        val accessChanged = account.roles != roles || account.enabled != enabled
        account.fullName = input.name.trim()
        account.roles = roles.toMutableSet()
        account.enabled = enabled
        val saved = accounts.saveAndFlush(account)
        if (accessChanged) sessions.revoke(account.username)
        return saved.view()
    }

    /** Sets a temporary password: the employee must change it at the next sign-in. */
    fun resetPassword(id: UUID, temporaryPassword: String): StaffView {
        val account = account(id)
        account.passwordHash = encoder.encode(temporaryPassword)!!
        account.passwordChangedAt = clock.instant()
        account.mustChangePassword = true
        val saved = accounts.saveAndFlush(account)
        sessions.revoke(account.username)
        return saved.view()
    }

    /** At least one active administrator must remain; the admin rows are locked to serialize concurrent edits. */
    private fun checkLastAdmin(account: Account, roles: Set<StaffRole>, enabled: Boolean) {
        val isActiveAdmin = account.enabled && StaffRole.ADMIN in account.roles
        if (!isActiveAdmin) return
        val staysActiveAdmin = enabled && StaffRole.ADMIN in roles
        if (staysActiveAdmin) return
        val admins = accounts.lockActiveWithRole(StaffRole.ADMIN)
        if (admins.size > 1) return
        val field = if (enabled) "roles" else "enabled"
        fieldError(field, Metadata.Errors.STAFF_LAST_ADMIN)
    }

    private fun account(id: UUID): Account =
        accounts.findById(id).orElse(null) ?: notFound(Metadata.Errors.STAFF_NOT_FOUND)

    @Transactional(readOnly = true)
    override fun byUsername(username: String): StaffMember? {
        val account = accounts.findByUsernameIgnoreCase(username) ?: return null
        return member(account)
    }

    @Transactional(readOnly = true)
    override fun byId(id: UUID): StaffMember? {
        val account = accounts.findById(id).orElse(null) ?: return null
        return member(account)
    }

    @Transactional(readOnly = true)
    override fun withRole(role: StaffRole): List<StaffMember> {
        val found = mutableListOf<StaffMember>()
        for (account in accounts.findAllByOrderByEnabledDescFullNameAsc()) {
            val member = member(account) ?: continue
            if (role in member.roles) found.add(member)
        }
        return found
    }

    private fun member(account: Account): StaffMember? {
        if (!account.enabled) return null
        return StaffMember(account.id!!, account.username, account.fullName, account.roles.toSet())
    }

    private fun Account.view() =
        StaffView(id!!, username, fullName, roles.sorted(), enabled, mustChangePassword, version)
}
