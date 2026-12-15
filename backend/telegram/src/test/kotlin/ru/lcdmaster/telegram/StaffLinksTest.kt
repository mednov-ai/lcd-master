package ru.lcdmaster.telegram

import io.mockk.every
import io.mockk.mockk
import io.mockk.slot
import io.mockk.verify
import java.security.MessageDigest
import java.time.Clock
import java.time.Instant
import java.time.ZoneOffset
import java.util.HexFormat
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import ru.lcdmaster.common.contract.StaffDirectory
import ru.lcdmaster.common.contract.StaffMember
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.common.error.ApiException
import ru.lcdmaster.telegram.config.TelegramProperties
import ru.lcdmaster.telegram.entity.TgStaffLink
import ru.lcdmaster.telegram.entity.TgStaffLinkCode
import ru.lcdmaster.telegram.repo.TgStaffLinkCodeRepository
import ru.lcdmaster.telegram.repo.TgStaffLinkRepository
import ru.lcdmaster.telegram.service.StaffLinks

class StaffLinksTest {
    private val links = mockk<TgStaffLinkRepository>(relaxed = true)
    private val codes = mockk<TgStaffLinkCodeRepository>(relaxed = true)
    private val staff = mockk<StaffDirectory>()
    private val now = Instant.parse("2026-12-11T09:00:00Z")
    private val clock = Clock.fixed(now, ZoneOffset.UTC)
    private val bot = TelegramProperties(botToken = "1:abc", botUsername = "lcd_bot")
    private val olgaId = UUID.fromString("00000000-0000-0000-0000-0000000000a1")
    private val olga = StaffMember(olgaId, "olga", "Olga", setOf(StaffRole.SELLER))
    private val service = StaffLinks(links, codes, staff, bot, clock)

    private fun hash(code: String) =
        HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(code.toByteArray()))

    @Test
    fun `a link is one-time, lives 10 minutes, keeps only the hash and replaces the old code`() {
        val old = TgStaffLinkCode(olgaId, "old", now)
        every { codes.findByAccountId(olgaId) } returns old
        val saved = slot<TgStaffLinkCode>()
        every { codes.save(capture(saved)) } answers { saved.captured }

        val link = service.issue(olgaId)

        verify { codes.delete(old) }
        val code = link.url.substringAfter("https://t.me/lcd_bot?start=staff_")
        assertEquals(32, code.length)
        assertEquals(hash(code), saved.captured.codeHash)
        assertEquals(now.plusSeconds(600), link.expiresAt)
    }

    @Test
    fun `without the bot there is no link`() {
        val off = StaffLinks(links, codes, staff, TelegramProperties(), clock)
        every { links.findByAccountId(olgaId) } returns null
        assertFalse(off.status(olgaId).available)
        assertThrows<ApiException> { off.issue(olgaId) }
    }

    @Test
    fun `a valid code links the Telegram and drops older links of the account and of the user`() {
        val code = "c".repeat(32)
        val stored = TgStaffLinkCode(olgaId, hash(code), now.plusSeconds(60))
        every { codes.findByCodeHash(hash(code)) } returns stored
        every { staff.byId(olgaId) } returns olga
        val ofAccount = TgStaffLink(olgaId, 1, 10, now)
        val ofUser = TgStaffLink(UUID.randomUUID(), 5, 50, now)
        every { links.findByAccountId(olgaId) } returns ofAccount
        every { links.findByTelegramUserId(5) } returns ofUser
        val saved = slot<TgStaffLink>()
        every { links.save(capture(saved)) } answers { saved.captured }

        assertEquals(olga, service.link(code, 5, 50))

        verify { codes.delete(stored) }
        verify { links.delete(ofAccount) }
        verify { links.delete(ofUser) }
        val link = saved.captured
        assertEquals(listOf(olgaId, 5L, 50L), listOf(link.accountId, link.telegramUserId, link.chatId))
    }

    @Test
    fun `an expired, used or unknown code links nothing`() {
        val code = "e".repeat(32)
        val expired = TgStaffLinkCode(olgaId, hash(code), now.minusSeconds(1))
        every { codes.findByCodeHash(hash(code)) } returnsMany listOf(expired, null)
        assertNull(service.link(code, 5, 50))
        verify { codes.delete(expired) }
        assertNull(service.link(code, 5, 50))
        verify(exactly = 0) { links.save(any()) }
    }

    @Test
    fun `only enabled sellers and administrators get requests and may take them`() {
        val ivanId = UUID.fromString("00000000-0000-0000-0000-0000000000a2")
        val masterId = UUID.fromString("00000000-0000-0000-0000-0000000000a3")
        every { links.findAllByOrderByLinkedAtAsc() } returns listOf(
            TgStaffLink(olgaId, 1, 10, now), TgStaffLink(ivanId, 2, 20, now), TgStaffLink(masterId, 3, 30, now),
        )
        every { staff.byId(olgaId) } returns olga
        every { staff.byId(ivanId) } returns null
        every { staff.byId(masterId) } returns StaffMember(masterId, "max", "Max", setOf(StaffRole.MASTER))
        every { links.findByTelegramUserId(1) } returns TgStaffLink(olgaId, 1, 10, now)
        every { links.findByTelegramUserId(3) } returns TgStaffLink(masterId, 3, 30, now)
        every { links.findByTelegramUserId(9) } returns null

        assertEquals(listOf(10L), service.recipients().map { it.chatId })
        assertEquals(olga, service.employee(1))
        assertNull(service.employee(3))
        assertNull(service.employee(9))
        every { links.findByAccountId(olgaId) } returns null
        assertTrue(service.status(olgaId).available)
    }
}
