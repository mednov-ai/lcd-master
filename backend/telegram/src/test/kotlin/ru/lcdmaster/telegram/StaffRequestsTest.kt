package ru.lcdmaster.telegram

import io.mockk.every
import io.mockk.mockk
import io.mockk.slot
import io.mockk.verify
import java.time.Clock
import java.time.Instant
import java.time.ZoneOffset
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import ru.lcdmaster.common.contract.RepairRequests
import ru.lcdmaster.common.contract.StaffMember
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.dto.RepairRequestCreated
import ru.lcdmaster.dto.RepairRequestStatusChanged
import ru.lcdmaster.telegram.entity.TgStaffPost
import ru.lcdmaster.telegram.repo.TgStaffPostRepository
import ru.lcdmaster.telegram.service.BotApi
import ru.lcdmaster.telegram.service.BotResult
import ru.lcdmaster.telegram.service.BotTexts
import ru.lcdmaster.telegram.service.StaffLinks
import ru.lcdmaster.telegram.service.StaffRecipient
import ru.lcdmaster.telegram.service.StaffRequests
import ru.lcdmaster.telegram.service.TakeResult

class StaffRequestsTest {
    private val bot = mockk<BotApi>()
    private val posts = mockk<TgStaffPostRepository>(relaxed = true)
    private val links = mockk<StaffLinks>(relaxed = true)
    private val requests = mockk<RepairRequests>()
    private val clock = Clock.fixed(Instant.parse("2026-12-11T09:00:00Z"), ZoneOffset.UTC)
    private val texts = BotTexts(fakeMessages(), "https://example.test/lcd")
    private val notice = requestNotice()
    private val markup = slot<Map<String, Any>>()
    private val olga = UUID.fromString("00000000-0000-0000-0000-0000000000a1")
    private val ivan = UUID.fromString("00000000-0000-0000-0000-0000000000a2")
    private val staff = StaffRequests(bot, texts, posts, links, requests, clock)

    private fun buttons(): List<Map<*, *>> =
        ((markup.captured["inline_keyboard"] as List<*>).single() as List<*>).map { it as Map<*, *> }

    @Test
    fun `a new request goes to every recipient with Take and Open in the admin, each message is remembered`() {
        every { links.recipients() } returns listOf(StaffRecipient(olga, 70, "Olga"), StaffRecipient(ivan, 80, "Ivan"))
        every { bot.sendMessage(70, any(), capture(markup)) } returns sent(31)
        every { bot.sendMessage(80, any(), any()) } returns sent(41)
        val saved = mutableListOf<TgStaffPost>()
        every { posts.save(capture(saved)) } answers { saved.last() }

        staff.created(RepairRequestCreated(notice))

        val text = texts.request(notice)
        verify { bot.sendMessage(70, text, any()) }
        verify { bot.sendMessage(80, text, any()) }
        assertEquals("take:${notice.id}", buttons()[0]["callback_data"])
        assertEquals("https://example.test/lcd/admin/requests", buttons()[1]["url"])
        assertEquals(listOf(olga to 31L, ivan to 41L), saved.map { it.accountId to it.messageId })
    }

    @Test
    fun `nobody linked - nothing is sent`() {
        every { links.recipients() } returns emptyList()
        staff.created(RepairRequestCreated(notice))
        verify(exactly = 0) { bot.sendMessage(any(), any(), any()) }
    }

    @Test
    fun `an employee who blocked the bot is unlinked and his copy is not remembered`() {
        every { links.recipients() } returns listOf(StaffRecipient(olga, 70, "Olga"))
        every { bot.sendMessage(70, any(), any()) } returns BotResult(false, 403, null)
        staff.created(RepairRequestCreated(notice))
        verify { links.forgetChat(70) }
        verify(exactly = 0) { posts.save(any()) }
    }

    @Test
    fun `a status change edits every copy, Take disappears, the taker is shown`() {
        every { posts.findAllByRequestId(notice.id) } returns listOf(
            TgStaffPost(notice.id, olga, 70, 31, clock.instant()),
            TgStaffPost(notice.id, ivan, 80, 41, clock.instant()),
        )
        every { bot.editMessageText(70, 31, any(), capture(markup)) } returns sent()
        every { bot.editMessageText(80, 41, any(), any()) } returns sent()
        val taken = requestNotice("IN_PROGRESS").copy(takenBy = "Olga")

        staff.changed(RepairRequestStatusChanged(taken))

        val text = texts.request(taken)
        verify { bot.editMessageText(70, 31, text, any()) }
        verify { bot.editMessageText(80, 41, text, any()) }
        assertEquals(listOf("https://example.test/lcd/admin/requests"), buttons().map { it["url"] })
    }

    @Test
    fun `take is in the account name and only with rights`() {
        every { links.employee(7) } returns StaffMember(olga, "olga", "Olga", setOf(StaffRole.SELLER))
        every { links.employee(8) } returns null
        every { requests.take(notice.id, olga, "Olga") } returnsMany listOf(true, false)

        assertEquals(TakeResult.TAKEN, staff.take(notice.id, 7))
        assertEquals(TakeResult.LATE, staff.take(notice.id, 7))
        assertEquals(TakeResult.NO_RIGHTS, staff.take(notice.id, 8))
        verify(exactly = 2) { requests.take(any(), any(), any()) }
    }
}
