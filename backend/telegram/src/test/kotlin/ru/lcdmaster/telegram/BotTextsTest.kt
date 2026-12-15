package ru.lcdmaster.telegram

import java.time.Instant
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import ru.lcdmaster.dto.OrderStatusChanged
import ru.lcdmaster.telegram.service.BotTexts

class BotTextsTest {
    private val texts = BotTexts(fakeMessages(), "https://example.test/lcd/")
    private val link = "telegram.order.link[https://example.test/lcd/o/$CODE]"

    private fun event(status: String, phone: String? = "+79636564312") =
        OrderStatusChanged(card(status), "+79161234567", 7500, false, "Sovkhoznaya 18", phone)

    @Test
    fun `a card has the number, the device, the status, the sum with from and the tracking link`() {
        val expected = listOf(
            "telegram.order.card[Z-FOX-07, Nokia 3310, name-READY]",
            "telegram.order.sum[telegram.sum-from[4500]]",
            link,
        )
        assertEquals(expected.joinToString("\n"), texts.card(card()))
    }

    @Test
    fun `customers hear about accepted, approval, ready, refused and issued, each with the link`() {
        assertEquals("telegram.notify.accepted[Z-FOX-07, Nokia 3310]\n$link", texts.notice(event("ACCEPTED")))
        assertEquals(
            "telegram.notify.approval[Z-FOX-07, telegram.sum[7500], +79636564312]\n$link",
            texts.notice(event("AWAITING_APPROVAL")),
        )
        assertEquals(
            "telegram.notify.approval[Z-FOX-07, telegram.sum[7500], ${Metadata.Shop.PHONE}]\n$link",
            texts.notice(event("AWAITING_APPROVAL", phone = null)),
        )
        assertEquals("telegram.notify.ready[Z-FOX-07, Nokia 3310, Sovkhoznaya 18]\n$link", texts.notice(event("READY")))
        val refused = "telegram.notify.refused[Z-FOX-07, Nokia 3310, Sovkhoznaya 18]\n$link"
        assertEquals(refused, texts.notice(event("REFUSED")))
        assertEquals("telegram.notify.issued[Z-FOX-07]\n$link", texts.notice(event("ISSUED")))
        assertEquals("telegram.notify.issued[Z-FOX-07]\n$link", texts.notice(event("ISSUED_UNREPAIRED")))
    }

    @Test
    fun `intermediate statuses are not sent`() {
        for (status in listOf("DIAGNOSTICS", "AWAITING_PART", "IN_REPAIR")) assertNull(texts.notice(event(status)))
    }

    @Test
    fun `a request for staff has the time in Moscow, services, total, name, phone, comment and status`() {
        val expected = listOf(
            "telegram.staff.title[11.12 12:05]",
            "telegram.staff.model[Apple iPhone 13]",
            "telegram.staff.item[Battery, telegram.sum-from[3990]]",
            "telegram.staff.item-no-price[Check]",
            "telegram.staff.total[telegram.sum-from[3990]]",
            "telegram.staff.name[Ann]",
            "telegram.staff.phone[+79161234567]",
            "telegram.staff.comment[after a fall]",
            "telegram.staff.status[telegram.staff.status.new]",
        )
        assertEquals(expected.joinToString("\n"), texts.request(requestNotice()))
        val taken = texts.request(requestNotice("IN_PROGRESS").copy(takenBy = "Olga P"))
        assertEquals(
            "telegram.staff.status[telegram.staff.outcome.by[telegram.staff.outcome.in-progress, Olga P]]",
            taken.lines().last(),
        )
    }

    @Test
    fun `the outcome of the call is shown under the request`() {
        val waiting = requestNotice("WAITING").copy(
            takenBy = "Olga", visitAt = Instant.parse("2026-12-12T12:00:00Z"), visitPointName = "Sovkhoznaya 18",
        )
        assertEquals(
            "telegram.staff.status[telegram.staff.outcome.by[" +
                "telegram.staff.outcome.waiting[12.12 15:00, Sovkhoznaya 18], Olga]]",
            texts.request(waiting).lines().last(),
        )
        val refused = requestNotice("CANCELLED").copy(cancelReason = "TOO_EXPENSIVE")
        assertEquals(
            "telegram.staff.status[telegram.staff.outcome.cancelled[request.cancel-reason.TOO_EXPENSIVE]]",
            texts.request(refused).lines().last(),
        )
        val old = requestNotice("CANCELLED")
        assertEquals(
            "telegram.staff.status[telegram.staff.outcome.cancelled-plain]",
            texts.request(old).lines().last(),
        )
        val done = requestNotice("DONE").copy(orderNumber = "Z-FOX-07")
        assertEquals(
            "telegram.staff.status[telegram.staff.outcome.done[Z-FOX-07]]",
            texts.request(done).lines().last(),
        )
    }

    @Test
    fun `without the site address there are no links`() {
        val bare = BotTexts(fakeMessages(), "")
        assertNull(bare.link(CODE))
        assertNull(bare.adminUrl())
        assertEquals("telegram.notify.issued[Z-FOX-07]", bare.notice(event("ISSUED")))
        assertEquals("https://example.test/lcd/admin/requests", texts.adminUrl())
    }
}
