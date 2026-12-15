package ru.lcdmaster.push

import io.mockk.every
import io.mockk.mockk
import io.mockk.verify
import java.time.Instant
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Test
import ru.lcdmaster.common.contract.StaffDirectory
import ru.lcdmaster.common.contract.StaffMember
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.dto.RepairRequestCreated
import ru.lcdmaster.dto.RequestNotice
import ru.lcdmaster.push.entity.PushSubscription
import ru.lcdmaster.push.repo.PushSubscriptionRepository
import ru.lcdmaster.push.service.PushSender
import ru.lcdmaster.push.service.RequestPushes
import ru.lcdmaster.push.service.SendResult

class RequestPushesTest {
    private val now = Instant.parse("2026-12-15T10:00:00Z")
    private val repo = mockk<PushSubscriptionRepository>()
    private val staff = mockk<StaffDirectory>()
    private val sender = mockk<PushSender> { every { send(any(), any()) } returns SendResult.SENT }
    private val messages = mockk<Messages> {
        every { get(any(), *anyVararg()) } answers {
            firstArg<String>() + ":" + secondArg<Array<Any>>().joinToString("|")
        }
    }
    private val pushes = RequestPushes(repo, staff, sender, messages)

    private val seller = UUID.randomUUID()
    private val master = UUID.randomUUID()
    private val disabled = UUID.randomUUID()

    private val notice = RequestNotice(
        UUID.randomUUID(), "NEW", now, "+79001234567", "Anna", "iPhone 13", "cracked screen", emptyList(),
    )

    private fun device(account: UUID) =
        PushSubscription(account, "https://fcm.googleapis.com/$account", "k", "a", "D", now)

    @Test
    fun `a new request goes to sellers and administrators only`() {
        val toSeller = device(seller)
        every { repo.findAllByOrderByCreatedAtAsc() } returns listOf(toSeller, device(master), device(disabled))
        every { staff.byId(seller) } returns StaffMember(seller, "olga", "Olga", setOf(StaffRole.SELLER))
        every { staff.byId(master) } returns StaffMember(master, "ivan", "Ivan", setOf(StaffRole.MASTER))
        every { staff.byId(disabled) } returns null

        pushes.created(RepairRequestCreated(notice))

        verify(exactly = 1) { sender.send(any(), any()) }
        verify { sender.send(toSeller, any()) }
    }

    @Test
    fun `the notification has the model and the name, no phone and no comment`() {
        val message = pushes.message(notice)
        assertEquals("${Metadata.Texts.NEW_BODY}:iPhone 13|Anna", message.body)
        assertEquals(Metadata.Push.REQUESTS_PATH, message.path)
        assertEquals(notice.id.toString(), message.tag)
        val all = message.toString()
        assertFalse(all.contains("9001234567"))
        assertFalse(all.contains("cracked"))
    }

    @Test
    fun `a request without a model or a name still says it is new`() {
        val empty = notice.copy(name = null, modelName = " ")
        assertEquals("${Metadata.Texts.NEW_BODY_EMPTY}:", pushes.message(empty).body)
    }
}
