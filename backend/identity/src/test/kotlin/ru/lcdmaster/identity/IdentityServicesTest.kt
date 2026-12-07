package ru.lcdmaster.identity

import io.mockk.every
import io.mockk.justRun
import io.mockk.mockk
import io.mockk.verify
import java.time.Clock
import java.time.Instant
import java.time.ZoneOffset
import java.util.Optional
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.http.HttpStatus
import org.springframework.mock.web.MockHttpServletRequest
import org.springframework.mock.web.MockHttpServletResponse
import org.springframework.security.crypto.password.PasswordEncoder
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
        every { encoder.encode(any()) } returns "DUMMY"
        every { encoder.matches(any(), any()) } returns false
        every { encoder.matches("right", "HASH") } returns true
        every { accounts.findByUsernameIgnoreCase(any()) } returns null
        every { accounts.findByUsernameIgnoreCase("anna") } returns account
    }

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
    fun `password with registered passkey leads to passkey stage`() {
        every { passkeys.count("anna") } returns 1
        val r = req()
        val state = auth.passwordLogin("anna", "right", r, MockHttpServletResponse())
        assertEquals(AuthStage.PASSKEY_REQUIRED, state.stage)
        assertEquals("anna", r.getSession(false)!!.getAttribute(Metadata.Session.PENDING_USER))
        assertEquals(AuthStage.PASSKEY_REQUIRED, auth.state(r, null).stage)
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
