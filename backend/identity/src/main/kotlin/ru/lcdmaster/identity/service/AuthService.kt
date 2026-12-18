package ru.lcdmaster.identity.service

import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import java.time.Clock
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken
import org.springframework.security.core.Authentication
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.security.web.context.HttpSessionSecurityContextRepository
import org.springframework.security.web.webauthn.api.AuthenticatorAssertionResponse
import org.springframework.security.web.webauthn.api.PublicKeyCredential
import org.springframework.security.web.webauthn.api.PublicKeyCredentialRequestOptions
import org.springframework.security.web.webauthn.management.ImmutablePublicKeyCredentialRequestOptionsRequest
import org.springframework.security.web.webauthn.management.RelyingPartyAuthenticationRequest
import org.springframework.security.web.webauthn.management.WebAuthnRelyingPartyOperations
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.error.fieldError
import ru.lcdmaster.common.error.unauthorized
import ru.lcdmaster.identity.entity.Account
import ru.lcdmaster.identity.repo.AccountRepository
import ru.lcdmaster.identity.dto.AuthStage
import ru.lcdmaster.identity.dto.AuthState
import ru.lcdmaster.identity.Metadata
import ru.lcdmaster.common.Metadata as CommonMetadata
import ru.lcdmaster.identity.Metadata.Session.REQUEST_OPTIONS

/**
 * Sign-in by either of two ways, each enough on its own: username and password, or a passkey
 * (the owner is found by the passkey itself, no username is typed).
 */
@Service
class AuthService(
    private val accounts: AccountRepository,
    private val encoder: PasswordEncoder,
    private val attempts: LoginAttempts,
    private val passkeys: PasskeyService,
    private val relying: WebAuthnRelyingPartyOperations,
    private val sessions: StaffSessions,
    private val clock: Clock,
) {
    private val contexts = HttpSessionSecurityContextRepository()
    // Hash for unknown usernames: the check takes as long as for a real account.
    private val dummyHash by lazy { encoder.encode("lcd-dummy-password")!! }

    @Transactional(readOnly = true)
    fun state(auth: Authentication?): AuthState {
        val username = fullUsername(auth) ?: return AuthState(AuthStage.ANONYMOUS)
        val account = accounts.findByUsernameIgnoreCase(username)
        if (account == null || !account.enabled) return AuthState(AuthStage.ANONYMOUS)
        return fullState(account)
    }

    /** The password alone signs in, whether the employee has passkeys or not. */
    @Transactional
    fun passwordLogin(username: String, password: String, req: HttpServletRequest, res: HttpServletResponse): AuthState {
        val address = address(req)
        attempts.check(username, address)
        val account = accounts.findByUsernameIgnoreCase(username.trim())
        val ok = if (account == null) {
            encoder.matches(password, dummyHash)
            false
        } else encoder.matches(password, account.passwordHash) && account.enabled
        if (!ok || account == null) {
            attempts.failed(username, address)
            unauthorized(Metadata.Errors.BAD_CREDENTIALS)
        }
        establish(account, req, res)
        return fullState(account)
    }

    /** Options for a passkey of anyone: no username, the browser offers the site's passkeys on the device. */
    fun passkeyOptions(req: HttpServletRequest): PublicKeyCredentialRequestOptions {
        val options = relying.createCredentialRequestOptions(ImmutablePublicKeyCredentialRequestOptionsRequest(null))
        req.getSession(true).setAttribute(REQUEST_OPTIONS, options)
        return options
    }

    /** The passkey alone signs in; the employee is the owner of the passkey. */
    @Transactional
    fun passkeyLogin(
        credential: PublicKeyCredential<AuthenticatorAssertionResponse>,
        req: HttpServletRequest,
        res: HttpServletResponse,
    ): AuthState {
        val address = address(req)
        attempts.checkAddress(address)
        val session = req.getSession(false) ?: unauthorized(Metadata.Errors.PASSKEY_FAILED)
        val options = session.getAttribute(REQUEST_OPTIONS) as? PublicKeyCredentialRequestOptions
            ?: unauthorized(Metadata.Errors.PASSKEY_FAILED)
        session.removeAttribute(REQUEST_OPTIONS)
        val account = passkeyOwner(options, credential)
        if (account == null) {
            attempts.failedAddress(address)
            unauthorized(Metadata.Errors.PASSKEY_FAILED)
        }
        establish(account, req, res)
        return fullState(account)
    }

    /** Enabled account of a valid passkey, or null: a bad signature and a missing account look the same. */
    private fun passkeyOwner(
        options: PublicKeyCredentialRequestOptions,
        credential: PublicKeyCredential<AuthenticatorAssertionResponse>,
    ): Account? {
        val user = try {
            relying.authenticate(RelyingPartyAuthenticationRequest(options, credential))
        } catch (_: RuntimeException) {
            return null
        }
        val account = accounts.findByUsernameIgnoreCase(user.name) ?: return null
        if (!account.enabled) return null
        return account
    }

    fun logout(req: HttpServletRequest) {
        req.getSession(false)?.invalidate()
        SecurityContextHolder.clearContext()
    }

    /** Re-checks the password of a signed-in employee (e.g. before deleting the last passkey). */
    @Transactional(readOnly = true)
    fun verifyPassword(username: String, password: String?): Boolean {
        val account = accounts.findByUsernameIgnoreCase(username) ?: return false
        return password != null && encoder.matches(password, account.passwordHash)
    }

    /**
     * Changes the own password and ends the other sessions of the employee.
     * After a temporary password the session gets the employee's roles.
     */
    @Transactional
    fun changePassword(
        auth: Authentication,
        current: String,
        next: String,
        req: HttpServletRequest,
        res: HttpServletResponse,
    ): AuthState {
        val account = accounts.findByUsernameIgnoreCase(auth.name) ?: unauthorized()
        if (!encoder.matches(current, account.passwordHash)) {
            fieldError("current", Metadata.Errors.PASSWORD_CURRENT_WRONG)
        }
        if (next == current) fieldError("next", Metadata.Errors.PASSWORD_SAME)
        account.passwordHash = encoder.encode(next)!!
        account.passwordChangedAt = clock.instant()
        val wasTemporary = account.mustChangePassword
        account.mustChangePassword = false
        sessions.revoke(account.username, req.getSession(false)?.id)
        if (wasTemporary) establish(account, req, res)
        return fullState(account)
    }

    private fun establish(account: Account, req: HttpServletRequest, res: HttpServletResponse) {
        val session = req.getSession(true)
        session.removeAttribute(REQUEST_OPTIONS)
        req.changeSessionId()
        val ctx = SecurityContextHolder.createEmptyContext()
        val authorities = staffAuthorities(account)
        ctx.authentication = UsernamePasswordAuthenticationToken.authenticated(account.username, null, authorities)
        SecurityContextHolder.setContext(ctx)
        contexts.saveContext(ctx, req, res)
    }

    private fun fullState(account: Account): AuthState = AuthState(
        stage = AuthStage.FULL,
        id = account.id,
        username = account.username,
        passkeys = passkeys.count(account.username),
        name = account.fullName,
        roles = account.roles.sorted(),
        mustChangePassword = account.mustChangePassword,
    )

    /** Name of a fully signed-in employee: after the passkey step, not in the middle of it. */
    private fun fullUsername(auth: Authentication?): String? {
        if (auth == null || !auth.isAuthenticated) return null
        if (auth !is UsernamePasswordAuthenticationToken) return null
        return auth.name
    }
}

/** Address of the client for the sign-in attempt limits. */
private fun address(req: HttpServletRequest): String = req.remoteAddr ?: Metadata.Login.UNKNOWN_ADDRESS

/** Roles of the employee, or only the "change password" mark while the password is temporary. */
internal fun staffAuthorities(account: Account): List<SimpleGrantedAuthority> {
    if (account.mustChangePassword) {
        return listOf(SimpleGrantedAuthority(CommonMetadata.Access.PASSWORD_CHANGE_REQUIRED))
    }
    val result = mutableListOf<SimpleGrantedAuthority>()
    for (role in account.roles) {
        result.add(SimpleGrantedAuthority(CommonMetadata.Access.ROLE_PREFIX + role.name))
    }
    return result
}
