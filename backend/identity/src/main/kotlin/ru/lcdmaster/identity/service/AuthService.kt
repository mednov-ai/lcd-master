package ru.lcdmaster.identity.service

import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.time.format.DateTimeParseException
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken
import org.springframework.security.core.Authentication
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.security.web.context.HttpSessionSecurityContextRepository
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
import ru.lcdmaster.identity.Metadata.Session.PENDING_AT
import ru.lcdmaster.identity.Metadata.Session.PENDING_USER
import ru.lcdmaster.identity.Metadata.Session.REQUEST_OPTIONS

/**
 * Two-step sign-in: password, then a passkey (when the employee has passkeys).
 * Until the passkey is confirmed the session holds only the pending username, without authorities.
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
    fun state(req: HttpServletRequest, auth: Authentication?): AuthState {
        val username = fullUsername(auth)
        if (username != null) {
            val account = accounts.findByUsernameIgnoreCase(username)
            if (account != null && account.enabled) return fullState(account)
        }
        if (pendingUsername(req) != null) return AuthState(AuthStage.PASSKEY_REQUIRED)
        return AuthState(AuthStage.ANONYMOUS)
    }

    @Transactional
    fun passwordLogin(username: String, password: String, req: HttpServletRequest, res: HttpServletResponse): AuthState {
        val address = req.remoteAddr ?: "unknown"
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
        if (passkeys.count(account.username) == 0) {
            establish(account, req, res)
            return fullState(account)
        }
        SecurityContextHolder.clearContext()
        val session = req.getSession(true)
        req.changeSessionId()
        session.removeAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY)
        session.setAttribute(PENDING_USER, account.username)
        session.setAttribute(PENDING_AT, clock.instant().toString())
        return AuthState(AuthStage.PASSKEY_REQUIRED)
    }

    fun passkeyOptions(req: HttpServletRequest): PublicKeyCredentialRequestOptions {
        val username = pendingUsername(req) ?: unauthorized(Metadata.Errors.PASSKEY_NOT_PENDING)
        val request = ImmutablePublicKeyCredentialRequestOptionsRequest(userToken(username))
        val options = relying.createCredentialRequestOptions(request)
        req.getSession(false)!!.setAttribute(REQUEST_OPTIONS, options)
        return options
    }

    @Transactional
    fun passkeyLogin(
        credential: org.springframework.security.web.webauthn.api.PublicKeyCredential<
            org.springframework.security.web.webauthn.api.AuthenticatorAssertionResponse>,
        req: HttpServletRequest,
        res: HttpServletResponse,
    ): AuthState {
        val username = pendingUsername(req) ?: unauthorized(Metadata.Errors.PASSKEY_NOT_PENDING)
        val session = req.getSession(false)!!
        val options = session.getAttribute(REQUEST_OPTIONS) as? PublicKeyCredentialRequestOptions
            ?: unauthorized(Metadata.Errors.PASSKEY_FAILED)
        session.removeAttribute(REQUEST_OPTIONS)
        val user = try {
            relying.authenticate(RelyingPartyAuthenticationRequest(options, credential))
        } catch (_: RuntimeException) {
            unauthorized(Metadata.Errors.PASSKEY_FAILED)
        }
        if (!user.name.equals(username, ignoreCase = true))
            unauthorized(Metadata.Errors.PASSKEY_FOREIGN)
        val account = accounts.findByUsernameIgnoreCase(username)
        if (account == null || !account.enabled) unauthorized()
        establish(account, req, res)
        return fullState(account)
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
        session.removeAttribute(PENDING_USER)
        session.removeAttribute(PENDING_AT)
        session.removeAttribute(REQUEST_OPTIONS)
        req.changeSessionId()
        val ctx = SecurityContextHolder.createEmptyContext()
        val authorities = staffAuthorities(account)
        ctx.authentication = UsernamePasswordAuthenticationToken.authenticated(account.username, null, authorities)
        SecurityContextHolder.setContext(ctx)
        contexts.saveContext(ctx, req, res)
    }

    private fun pendingUsername(req: HttpServletRequest): String? {
        val session = req.getSession(false) ?: return null
        val user = session.getAttribute(PENDING_USER) as? String ?: return null
        val at = session.getAttribute(PENDING_AT) as? String ?: return null
        val started = try {
            Instant.parse(at)
        } catch (_: DateTimeParseException) {
            return null
        }
        if (started.plus(PENDING_TTL).isBefore(clock.instant())) return null
        return user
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

    private companion object {
        val PENDING_TTL: Duration = Duration.ofMinutes(Metadata.Session.PENDING_TTL_MINUTES)
    }
}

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

/** Authentication of [username] without authorities: only to ask WebAuthn for request options. */
private fun userToken(username: String) = UsernamePasswordAuthenticationToken.authenticated(username, null, emptyList())
