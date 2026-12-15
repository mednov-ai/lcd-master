package ru.lcdmaster.telegram

import io.mockk.every
import io.mockk.mockk
import io.mockk.slot
import io.mockk.verify
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.util.UUID
import ru.lcdmaster.common.contract.CustomerOrders
import ru.lcdmaster.common.contract.StaffMember
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.telegram.service.BotApi
import ru.lcdmaster.telegram.service.BotTexts
import ru.lcdmaster.telegram.service.CustomerChat
import ru.lcdmaster.telegram.service.StaffLinks
import ru.lcdmaster.telegram.service.TelegramUsers
import tools.jackson.databind.json.JsonMapper

class CustomerChatTest {
    private val json = JsonMapper.builder().build()
    private val bot = mockk<BotApi>()
    private val users = mockk<TelegramUsers>(relaxed = true)
    private val orders = mockk<CustomerOrders>()
    private val texts = BotTexts(fakeMessages(), "https://example.test/lcd")
    private val links = mockk<StaffLinks>()
    private val chat = CustomerChat(bot, users, orders, texts, links)
    private val linkCode = "a".repeat(32)
    private val text = slot<String>()
    private val markup = slot<Map<String, Any>>()

    init {
        every { bot.sendMessage(50, capture(text), capture(markup)) } returns sent()
        every { users.phone(5) } returns null
        every { users.openedCodes(5) } returns emptyList()
    }

    private fun message(body: String) =
        chat.message(5, 50, json.readTree("""{"from":{"id":5},"chat":{"id":50},$body}"""))

    private fun buttons(): List<String> {
        val rows = markup.captured["keyboard"] as List<*>
        return (rows.single() as List<*>).map { (it as Map<*, *>)["text"] as String }
    }

    @Test
    fun `first start greets with My orders and Share phone`() {
        message(""""text":"/start"""")
        verify { users.seen(5, 50) }
        assertEquals(Metadata.Texts.WELCOME, text.captured)
        assertEquals(listOf(Metadata.Buttons.ORDERS, Metadata.Buttons.SHARE_PHONE), buttons())
        val share = ((markup.captured["keyboard"] as List<*>).single() as List<*>)[1] as Map<*, *>
        assertEquals(true, share["request_contact"])
    }

    @Test
    fun `start with a receipt code subscribes and shows the card`() {
        every { orders.byCode(CODE) } returns card()
        message(""""text":"/start $CODE"""")
        verify { users.rememberCode(5, CODE) }
        assertTrue(text.captured.startsWith("telegram.order.card[Z-FOX-07"))
        assertTrue(text.captured.contains("/o/$CODE"))
    }

    @Test
    fun `an unknown or malformed code gives the plain greeting and subscribes nothing`() {
        every { orders.byCode(CODE) } returns null
        message(""""text":"/start $CODE"""")
        message(""""text":"/start not-a-code"""")
        verify(exactly = 0) { users.rememberCode(any(), any()) }
        verify(exactly = 1) { orders.byCode(any()) }
        assertEquals(Metadata.Texts.WELCOME, text.captured)
    }

    @Test
    fun `my orders lists cards by phone and opened codes`() {
        every { users.phone(5) } returns "+79161234567"
        every { users.openedCodes(5) } returns listOf(CODE)
        every { orders.forCustomer("+79161234567", listOf(CODE)) } returns listOf(card("IN_REPAIR"), card("ISSUED"))
        message(""""text":"${Metadata.Buttons.ORDERS}"""")
        val blocks = text.captured.split("\n\n")
        assertEquals(Metadata.Texts.ORDERS_TITLE, blocks[0])
        assertEquals(3, blocks.size)
        assertEquals(listOf(Metadata.Buttons.ORDERS, Metadata.Buttons.UNLINK_PHONE), buttons())
    }

    @Test
    fun `no orders offers to share the phone`() {
        every { orders.forCustomer(null, emptyList()) } returns emptyList()
        message(""""text":"${Metadata.Buttons.ORDERS}"""")
        assertEquals(Metadata.Texts.ORDERS_NONE, text.captured)
    }

    @Test
    fun `own contact links the phone, a foreign one or one without a user id does not`() {
        message(""""contact":{"phone_number":"79161234567","user_id":5}""")
        verify { users.linkPhone(5, 50, "+79161234567") }
        assertEquals(Metadata.Texts.PHONE_LINKED, text.captured)

        message(""""contact":{"phone_number":"79161234568","user_id":6}""")
        assertEquals(Metadata.Texts.PHONE_FOREIGN, text.captured)
        message(""""contact":{"phone_number":"79161234569","first_name":"Typed"}""")
        verify(exactly = 1) { users.linkPhone(any(), any(), any()) }
    }

    @Test
    fun `unlink drops the phone`() {
        message(""""text":"${Metadata.Buttons.UNLINK_PHONE}"""")
        verify { users.unlinkPhone(5) }
        assertEquals(Metadata.Texts.PHONE_UNLINKED, text.captured)
    }

    @Test
    fun `any other text gets the hint with the keyboard`() {
        message(""""text":"when will it be ready?"""")
        assertEquals(Metadata.Texts.HINT, text.captured)
        assertEquals(listOf(Metadata.Buttons.ORDERS, Metadata.Buttons.SHARE_PHONE), buttons())
    }

    @Test
    fun `an employee link code connects his Telegram to the account`() {
        val olga = StaffMember(UUID.randomUUID(), "olga", "Olga", setOf(StaffRole.SELLER))
        every { links.link(linkCode, 5, 50) } returns olga
        message(""""text":"/start staff_$linkCode"""")
        assertEquals("telegram.link.done[Olga]", text.captured)
    }

    @Test
    fun `an old, used or broken link code links nothing`() {
        every { links.link(linkCode, 5, 50) } returns null
        message(""""text":"/start staff_$linkCode"""")
        assertEquals(Metadata.Link.EXPIRED, text.captured)
        message(""""text":"/start staff_short"""")
        assertEquals(Metadata.Link.EXPIRED, text.captured)
        verify(exactly = 1) { links.link(any(), any(), any()) }
    }
}
