package ru.lcdmaster.identity

import io.mockk.every
import io.mockk.justRun
import io.mockk.mockk
import io.mockk.slot
import io.mockk.verify
import java.time.Clock
import java.time.Instant
import java.time.ZoneOffset
import java.util.Optional
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertSame
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.http.HttpStatus
import org.springframework.mock.web.MockHttpServletRequest
import org.springframework.mock.web.MockHttpServletResponse
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.security.web.context.HttpSessionSecurityContextRepository
import org.springframework.security.web.webauthn.api.AuthenticatorAssertionResponse
import org.springframework.security.web.webauthn.api.PublicKeyCredential
import org.springframework.security.web.webauthn.api.PublicKeyCredentialRequestOptions
import org.springframework.security.web.webauthn.api.PublicKeyCredentialUserEntity
import org.springframework.security.web.webauthn.management.PublicKeyCredentialRequestOptionsRequest
import org.springframework.security.web.webauthn.management.WebAuthnRelyingPartyOperations
import ru.lcdmaster.common.error.ApiException
import ru.lcdmaster.identity.entity.Account
import ru.lcdmaster.identity.entity.WebAuthnCredentialRow
import ru.lcdmaster.identity.entity.WebAuthnUserRow
import ru.lcdmaster.identity.repo.AccountRepository
import ru.lcdmaster.identity.repo.WebAuthnCredentialRowRepository
import ru.lcdmaster.identity.repo.WebAuthnUserRowRepository
import ru.lcdmaster.identity.service.AuthService
import ru.lcdmaster.identity.service.LoginAttempts
import ru.lcdmaster.identity.service.PasskeyService
import ru.lcdmaster.identity.service.StaffSessions
import ru.lcdmaster.identity.dto.AuthStage
import ru.lcdmaster.identity.Metadata
import ru.lcdmaster.common.Metadata as CommonMetadata

class IdentityServicesTest {
    private val clock = Clock.fixed(Instant.parse("2026-12-04T10:00:00Z"), ZoneOffset.UTC)
    private val accounts = mockk<AccountRepository>()
    private val encoder = mockk<PasswordEncoder>()
    private val attempts = mockk<LoginAttempts>()
    private val passkeys = mockk<PasskeyService>()
    private val relying = mockk<WebAuthnRelyingPartyOperations>()
    private val sessions = mockk<StaffSessions>(relaxed = true)
    private val auth = AuthService(accounts, encoder, attempts, passkeys, relying, sessions, clock)

    private val account = Account("anna", "HASH", clock.instant(), clock.instant())

    init {
        justRun { attempts.check(any(), any()) }
        justRun { attempts.failed(any(), any()) }
        justRun { attempts.checkAddress(any()) }
        justRun { attempts.failedAddress(any()) }
        every { encoder.encode(any()) } returns "DUMMY"
        every { encoder.matches(any(), any()) } returns false
        every { encoder.matches("right", "HASH") } returns true
        every { accounts.findByUsernameIgnoreCase(any()) } returns null
        every { accounts.findByUsernameIgnoreCase("anna") } returns account
    }

    @AfterEach
    fun clearContext() = SecurityContextHolder.clearContext()

    private fun req() = MockHttpServletRequest().apply { remoteAddr = "10.0.0.1" }

    @Test
    fun `wrong password and unknown user give the same error and record attempt`() {
        val wrong = assertThrows<ApiException> { auth.passwordLogin("anna", "bad", req(), MockHttpServletResponse()) }
        val unknown = assertThrows<ApiException> { auth.passwordLogin("ghost", "bad", req(), MockHttpServletResponse()) }
        assertEquals(HttpStatus.UNAUTHORIZED, wrong.status)
        assertEquals(wrong.message, unknown.message)
        verify { attempts.failed("anna", "10.0.0.1") }
        verify { attempts.failed("ghost", "10.0.0.1") }
    }

    @Test
    fun `password with registered passkey signs in at once`() {
        every { passkeys.count("anna") } returns 1
        val r = req()
        val state = auth.passwordLogin("anna", "right", r, MockHttpServletResponse())
        assertEquals(AuthStage.FULL, state.stage)
        assertEquals(1, state.passkeys)
        val session = r.getSession(false)!!
        assertEquals(null, session.getAttribute("lcd.pendingUser"))
        assertNotNull(session.getAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY))
    }

    @Test
    fun `password without passkeys gives full stage`() {
        every { passkeys.count("anna") } returns 0
        val state = auth.passwordLogin("anna", "right", req(), MockHttpServletResponse())
        assertEquals(AuthStage.FULL, state.stage)
    }

    @Test
    fun `disabled account cannot log in`() {
        account.enabled = false
        assertThrows<ApiException> { auth.passwordLogin("anna", "right", req(), MockHttpServletResponse()) }
    }

    @Test
    fun `passkey options need no password and list no credentials`() {
        val options = mockk<PublicKeyCredentialRequestOptions>()
        val asked = slot<PublicKeyCredentialRequestOptionsRequest>()
        every { relying.createCredentialRequestOptions(capture(asked)) } returns options
        val r = req()
        assertSame(options, auth.passkeyOptions(r))
        assertNull(asked.captured.authentication)
        assertSame(options, r.getSession(false)!!.getAttribute(Metadata.Session.REQUEST_OPTIONS))
    }

    @Test
    fun `passkey alone signs in its owner`() {
        every { passkeys.count("anna") } returns 1
        val r = withOptions()
        every { relying.authenticate(any()) } returns owner("anna")
        val state = auth.passkeyLogin(credential(), r, MockHttpServletResponse())
        assertEquals(AuthStage.FULL, state.stage)
        assertEquals("anna", state.username)
        val session = r.getSession(false)!!
        assertNull(session.getAttribute(Metadata.Session.REQUEST_OPTIONS))
        assertNotNull(session.getAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY))
    }

    @Test
    fun `passkey of a temporary password allows only the password change`() {
        every { passkeys.count("anna") } returns 1
        account.mustChangePassword = true
        val r = withOptions()
        every { relying.authenticate(any()) } returns owner("anna")
        auth.passkeyLogin(credential(), r, MockHttpServletResponse())
        val names = SecurityContextHolder.getContext().authentication!!.authorities.map { it.authority }
        assertEquals(listOf(CommonMetadata.Access.PASSWORD_CHANGE_REQUIRED), names)
    }

    @Test
    fun `passkey of a disabled or missing account fails like a bad signature`() {
        account.enabled = false
        every { relying.authenticate(any()) } returns owner("anna")
        val disabled = assertThrows<ApiException> { passkeyLogin(withOptions()) }
        every { relying.authenticate(any()) } returns owner("ghost")
        val missing = assertThrows<ApiException> { passkeyLogin(withOptions()) }
        every { relying.authenticate(any()) } throws IllegalStateException("bad signature")
        val bad = assertThrows<ApiException> { passkeyLogin(withOptions()) }
        for (e in listOf(disabled, missing, bad)) {
            assertEquals(HttpStatus.UNAUTHORIZED, e.status)
            assertEquals(Metadata.Errors.PASSKEY_FAILED, e.code)
        }
        verify(exactly = 3) { attempts.failedAddress("10.0.0.1") }
    }

    @Test
    fun `passkey sign-in is refused while the address is locked`() {
        val locked = ApiException(HttpStatus.TOO_MANY_REQUESTS, Metadata.Errors.TOO_MANY_ATTEMPTS)
        every { attempts.checkAddress("10.0.0.1") } throws locked
        val e = assertThrows<ApiException> { passkeyLogin(withOptions()) }
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, e.status)
        verify(exactly = 0) { relying.authenticate(any()) }
    }

    @Test
    fun `passkey without requested options fails`() {
        val e = assertThrows<ApiException> { passkeyLogin(req()) }
        assertEquals(Metadata.Errors.PASSKEY_FAILED, e.code)
    }

    private fun passkeyLogin(r: MockHttpServletRequest) = auth.passkeyLogin(credential(), r, MockHttpServletResponse())

    private fun withOptions(): MockHttpServletRequest {
        val r = req()
        r.getSession(true)!!.setAttribute(Metadata.Session.REQUEST_OPTIONS, mockk<PublicKeyCredentialRequestOptions>())
        return r
    }

    private fun owner(name: String): PublicKeyCredentialUserEntity {
        val user = mockk<PublicKeyCredentialUserEntity>()
        every { user.name } returns name
        return user
    }

    private fun credential() = mockk<PublicKeyCredential<AuthenticatorAssertionResponse>>()

    @Test
    fun `last passkey requires password, others do not`() {
        val users = mockk<WebAuthnUserRowRepository>()
        val creds = mockk<WebAuthnCredentialRowRepository>(relaxed = true)
        val service = PasskeyService(users, creds, relying, mockk(relaxed = true))
        val row = WebAuthnCredentialRow("c1", "u1", "public-key", byteArrayOf(1), 0, true, false, false, null, null, null, "Phone", clock.instant(), clock.instant())
        every { users.findByName("anna") } returns WebAuthnUserRow("u1", "anna", "anna")
        every { creds.findById("c1") } returns Optional.of(row)

        every { creds.countByUserEntityUserId("u1") } returns 1
        val e = assertThrows<ApiException> { service.delete("anna", "c1") { false } }
        assertEquals(Metadata.Errors.PASSKEY_PASSWORD_REQUIRED, e.code)
        verify(exactly = 0) { creds.delete(any()) }

        every { creds.countByUserEntityUserId("u1") } returns 2
        service.delete("anna", "c1") { false }
        verify { creds.delete(row) }
    }

    @Test
    fun `someone else's passkey is not found`() {
        val users = mockk<WebAuthnUserRowRepository>()
        val creds = mockk<WebAuthnCredentialRowRepository>()
        val row = WebAuthnCredentialRow("c1", "other", "public-key", byteArrayOf(1), 0, true, false, false, null, null, null, "x", clock.instant(), clock.instant())
        every { users.findByName("anna") } returns WebAuthnUserRow("u1", "anna", "anna")
        every { creds.findById("c1") } returns Optional.of(row)
        val service = PasskeyService(users, creds, relying, mockk(relaxed = true))
        val e = assertThrows<ApiException> { service.rename("anna", "c1", "mine") }
        assertEquals(HttpStatus.NOT_FOUND, e.status)
    }
}
