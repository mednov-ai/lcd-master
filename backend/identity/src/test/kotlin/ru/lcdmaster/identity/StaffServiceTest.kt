package ru.lcdmaster.identity

import io.mockk.every
import io.mockk.mockk
import io.mockk.slot
import io.mockk.verify
import java.time.Clock
import java.time.Instant
import java.time.ZoneOffset
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.security.crypto.password.PasswordEncoder
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.common.error.ApiException
import ru.lcdmaster.identity.dto.StaffCreate
import ru.lcdmaster.identity.dto.StaffUpdate
import ru.lcdmaster.identity.entity.Account
import ru.lcdmaster.identity.repo.AccountRepository
import ru.lcdmaster.identity.service.StaffService
import ru.lcdmaster.identity.service.StaffSessions

class StaffServiceTest {
    private val clock = Clock.fixed(Instant.parse("2026-12-05T10:00:00Z"), ZoneOffset.UTC)
    private val accounts = mockk<AccountRepository>()
    private val encoder = mockk<PasswordEncoder>()
    private val sessions = mockk<StaffSessions>(relaxed = true)
    private val staff = StaffService(accounts, encoder, sessions, clock)

    init {
        every { encoder.encode(any()) } answers { "HASH:" + firstArg<String>() }
        every { accounts.save(any<Account>()) } answers { firstArg<Account>().also { it.id = it.id ?: uid(7) } }
        every { accounts.saveAndFlush(any<Account>()) } answers { firstArg() }
    }

    private fun account(id: UUID, username: String, vararg roles: StaffRole): Account {
        val account = Account(username, "HASH", clock.instant(), clock.instant())
        account.id = id
        account.roles = roles.toMutableSet()
        every { accounts.findById(id) } returns Optional.of(account)
        return account
    }

    @Test
    fun `new employee gets roles and must change the temporary password`() {
        every { accounts.existsByUsernameIgnoreCase("olga") } returns false
        val saved = slot<Account>()
        every { accounts.save(capture(saved)) } answers { saved.captured.also { it.id = uid(3) } }
        val view = staff.create(StaffCreate(" olga ", "Olga", setOf(StaffRole.SELLER, StaffRole.MASTER), "Temp-pass-1"))
        assertEquals("olga", saved.captured.username)
        assertEquals("HASH:Temp-pass-1", saved.captured.passwordHash)
        assertTrue(saved.captured.mustChangePassword)
        assertEquals(listOf(StaffRole.MASTER, StaffRole.SELLER), view.roles)
    }

    @Test
    fun `taken login is a field error`() {
        every { accounts.existsByUsernameIgnoreCase("olga") } returns true
        val error = assertThrows<ApiException> {
            staff.create(StaffCreate("olga", "Olga", setOf(StaffRole.SELLER), "Temp-pass-1"))
        }
        assertEquals(Metadata.Errors.STAFF_DUPLICATE, error.fields["username"])
    }

    @Test
    fun `role change ends the employee sessions, a name change does not`() {
        val seller = account(uid(5), "sveta", StaffRole.SELLER)
        staff.update(uid(5), StaffUpdate("Svetlana", setOf(StaffRole.SELLER), true))
        verify(exactly = 0) { sessions.revoke(any(), any()) }
        staff.update(uid(5), StaffUpdate("Svetlana", setOf(StaffRole.SELLER, StaffRole.MASTER), true))
        verify(exactly = 1) { sessions.revoke("sveta", null) }
        assertEquals(setOf(StaffRole.SELLER, StaffRole.MASTER), seller.roles)
    }

    @Test
    fun `the last active administrator keeps the role and stays enabled`() {
        val admin = account(uid(1), "boss", StaffRole.ADMIN)
        every { accounts.lockActiveWithRole(StaffRole.ADMIN) } returns listOf(admin)
        val dropRole = assertThrows<ApiException> {
            staff.update(uid(1), StaffUpdate("Boss", setOf(StaffRole.SELLER), true))
        }
        assertEquals(Metadata.Errors.STAFF_LAST_ADMIN, dropRole.fields["roles"])
        val disable = assertThrows<ApiException> {
            staff.update(uid(1), StaffUpdate("Boss", setOf(StaffRole.ADMIN), false))
        }
        assertEquals(Metadata.Errors.STAFF_LAST_ADMIN, disable.fields["enabled"])
        assertEquals(setOf(StaffRole.ADMIN), admin.roles)
    }

    @Test
    fun `an administrator may step down when another one remains`() {
        val first = account(uid(1), "boss", StaffRole.ADMIN)
        val second = account(uid(2), "deputy", StaffRole.ADMIN)
        every { accounts.lockActiveWithRole(StaffRole.ADMIN) } returns listOf(first, second)
        staff.update(uid(1), StaffUpdate("Boss", setOf(StaffRole.MASTER), true))
        assertEquals(setOf(StaffRole.MASTER), first.roles)
    }

    @Test
    fun `password reset makes it temporary and ends all sessions`() {
        val master = account(uid(4), "ivan", StaffRole.MASTER)
        staff.resetPassword(uid(4), "Temp-pass-2")
        assertEquals("HASH:Temp-pass-2", master.passwordHash)
        assertTrue(master.mustChangePassword)
        verify { sessions.revoke("ivan", null) }
    }

    @Test
    fun `directory hides disabled employees`() {
        val off = account(uid(9), "gone", StaffRole.SELLER)
        off.enabled = false
        assertNull(staff.byId(uid(9)))
        val on = account(uid(8), "here", StaffRole.SELLER)
        on.fullName = "Here"
        assertEquals("Here", staff.byId(uid(8))!!.name)
    }

    @Test
    fun `masters to assign are active employees with the master role`() {
        val ivan = account(uid(1), "ivan", StaffRole.MASTER)
        val olga = account(uid(2), "olga", StaffRole.SELLER)
        val anna = account(uid(3), "anna", StaffRole.MASTER, StaffRole.SELLER)
        val gone = account(uid(4), "gone", StaffRole.MASTER).apply { enabled = false }
        every { accounts.findAllByOrderByEnabledDescFullNameAsc() } returns listOf(ivan, olga, anna, gone)
        assertEquals(listOf("ivan", "anna"), staff.withRole(StaffRole.MASTER).map { it.username })
    }
}
