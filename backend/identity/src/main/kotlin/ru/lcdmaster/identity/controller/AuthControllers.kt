package ru.lcdmaster.identity.controller

import ru.lcdmaster.identity.dto.*
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.Authentication
import org.springframework.security.web.csrf.CsrfToken
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PatchMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import ru.lcdmaster.identity.service.AuthService
import ru.lcdmaster.identity.service.PasskeyService
import ru.lcdmaster.identity.service.StaffService
import ru.lcdmaster.common.Metadata as CommonMetadata
import java.util.UUID

@RestController
@RequestMapping("/api/v1/auth")
class AuthController(private val auth: AuthService) {
    /** Issues the CSRF token; it must be sent in a header with every modifying request. */
    @GetMapping("/csrf")
    fun csrf(req: HttpServletRequest): CsrfView {
        val token = req.getAttribute(CsrfToken::class.java.name) as CsrfToken
        return CsrfView(token.headerName, token.token)
    }

    @GetMapping("/me") fun me(req: HttpServletRequest, a: Authentication?) = auth.state(req, a)

    @PostMapping("/password")
    fun password(@Valid @RequestBody body: PasswordLogin, req: HttpServletRequest, res: HttpServletResponse) =
        auth.passwordLogin(body.username, body.password, req, res)

    @PostMapping("/passkey/options") fun passkeyOptions(req: HttpServletRequest) = auth.passkeyOptions(req)

    @PostMapping("/passkey")
    fun passkey(@Valid @RequestBody body: PasskeyLogin, req: HttpServletRequest, res: HttpServletResponse) =
        auth.passkeyLogin(body.credential!!, req, res)

    @PostMapping("/logout") @ResponseStatus(HttpStatus.NO_CONTENT)
    fun logout(req: HttpServletRequest) = auth.logout(req)
}

/** Security section: own passkeys and password. Requires a full sign-in. */
@RestController
@RequestMapping("/api/v1/admin/security")
@PreAuthorize(CommonMetadata.Access.STAFF)
class SecurityController(private val auth: AuthService, private val passkeys: PasskeyService) {
    @GetMapping("/passkeys") fun list(a: Authentication) = passkeys.list(a.name)

    @PostMapping("/passkeys/options") fun options(req: HttpServletRequest, a: Authentication) = passkeys.registrationOptions(req, a)

    @PostMapping("/passkeys") @ResponseStatus(HttpStatus.CREATED)
    fun register(@Valid @RequestBody body: PasskeyRegistration, req: HttpServletRequest, a: Authentication) {
        passkeys.register(req, a, body.credential!!, body.label)
    }

    @PatchMapping("/passkeys/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    fun rename(@PathVariable id: String, @Valid @RequestBody body: PasskeyLabel, a: Authentication) =
        passkeys.rename(a.name, id, body.label)

    @DeleteMapping("/passkeys/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    fun delete(@PathVariable id: String, @RequestBody(required = false) body: PasskeyDelete?, a: Authentication) =
        passkeys.delete(a.name, id) { auth.verifyPassword(a.name, body?.password) }

    /** Open also with a temporary password: that is the only thing such a session may do. */
    @PostMapping("/password")
    @PreAuthorize(CommonMetadata.Access.SIGNED_IN)
    fun changePassword(
        @Valid @RequestBody body: PasswordChange,
        req: HttpServletRequest,
        res: HttpServletResponse,
        a: Authentication,
    ) = auth.changePassword(a, body.current, body.next, req, res)
}

/** Employees and roles: administrators only. */
@RestController
@RequestMapping("/api/v1/admin/staff")
@PreAuthorize(CommonMetadata.Access.ADMIN)
class StaffController(private val staff: StaffService) {
    @GetMapping fun list() = staff.list()

    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    fun create(@Valid @RequestBody body: StaffCreate) = staff.create(body)

    @PutMapping("/{id}")
    fun update(@PathVariable id: UUID, @Valid @RequestBody body: StaffUpdate) = staff.update(id, body)

    @PostMapping("/{id}/password")
    fun resetPassword(@PathVariable id: UUID, @Valid @RequestBody body: StaffPasswordReset) =
        staff.resetPassword(id, body.temporaryPassword)
}
