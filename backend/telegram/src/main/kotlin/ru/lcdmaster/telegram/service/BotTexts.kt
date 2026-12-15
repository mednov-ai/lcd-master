package ru.lcdmaster.telegram.service

import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Component
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.dto.OrderCard
import ru.lcdmaster.dto.OrderStatusChanged
import ru.lcdmaster.dto.RequestNotice
import ru.lcdmaster.telegram.Metadata

/** Texts of the bot from messages.properties: order cards, status messages, requests for staff. */
@Component
class BotTexts(
    private val messages: Messages,
    @Value("\${lcd.site.public-url:}") private val publicUrl: String,
) {
    private val time = DateTimeFormatter.ofPattern(Metadata.Staff.TIME_FORMAT).withZone(ZoneId.of(Metadata.Staff.ZONE))

    fun get(code: String, vararg args: Any): String = messages.get(code, *args)

    /** The sum with the "from" mark when [from], formatted as on the site. */
    fun sum(rub: Int, from: Boolean): String {
        val code = if (from) Metadata.Texts.SUM_FROM else Metadata.Texts.SUM
        return messages.get(code, rub)
    }

    /** Number, device, status, the sum if known and the tracking link. */
    fun card(card: OrderCard): String {
        val lines = mutableListOf(messages.get(Metadata.Texts.CARD, card.number, card.deviceName, card.statusName))
        val rub = card.sumRub
        if (rub != null) lines.add(messages.get(Metadata.Texts.CARD_SUM, sum(rub, card.sumFrom)))
        val link = link(card.code)
        if (link != null) lines.add(link)
        return lines.joinToString("\n")
    }

    /** Message for the new status, or null for a status the customer is not told about. */
    fun notice(event: OrderStatusChanged): String? {
        val card = event.card
        val text = when (card.status) {
            ACCEPTED -> messages.get(Metadata.Notify.ACCEPTED, card.number, card.deviceName)
            AWAITING_APPROVAL -> messages.get(
                Metadata.Notify.APPROVAL, card.number, sum(event.totalRub, event.totalFrom),
                event.pointPhone ?: Metadata.Shop.PHONE,
            )
            READY -> messages.get(Metadata.Notify.READY, card.number, card.deviceName, event.pointAddress)
            REFUSED -> messages.get(Metadata.Notify.REFUSED, card.number, card.deviceName, event.pointAddress)
            ISSUED, ISSUED_UNREPAIRED -> messages.get(Metadata.Notify.ISSUED, card.number)
            else -> return null
        }
        val link = link(card.code) ?: return text
        return text + "\n" + link
    }

    /** The request as employees see it, with who took it. */
    fun request(notice: RequestNotice): String {
        val lines = mutableListOf(messages.get(Metadata.Staff.TITLE, time.format(notice.createdAt)))
        val model = notice.modelName
        if (model != null) lines.add(messages.get(Metadata.Staff.MODEL, model))
        for (item in notice.items) {
            val price = item.priceRub
            if (price == null) {
                lines.add(messages.get(Metadata.Staff.ITEM_NO_PRICE, item.serviceName))
            } else {
                lines.add(messages.get(Metadata.Staff.ITEM, item.serviceName, sum(price, item.fromPrice)))
            }
        }
        val priced = notice.items.filter { it.priceRub != null }
        if (priced.isNotEmpty()) {
            val total = priced.sumOf { it.priceRub!! }
            lines.add(messages.get(Metadata.Staff.TOTAL, sum(total, priced.any { it.fromPrice })))
        }
        val name = notice.name
        if (name != null) lines.add(messages.get(Metadata.Staff.NAME, name))
        lines.add(messages.get(Metadata.Staff.PHONE, notice.phone))
        val comment = notice.comment
        if (comment != null) lines.add(messages.get(Metadata.Staff.COMMENT, comment))
        lines.add(messages.get(Metadata.Staff.STATUS, outcome(notice)))
        return lines.joinToString("\n")
    }

    /** The tracking page of the order, or null without the site address. */
    fun link(code: String): String? {
        if (publicUrl.isBlank()) return null
        return messages.get(Metadata.Texts.TRACK_LINK, site() + Metadata.Api.TRACK_PATH + code)
    }

    fun adminUrl(): String? = if (publicUrl.isBlank()) null else site() + Metadata.Staff.ADMIN_PATH

    private fun site() = publicUrl.trimEnd('/')

    private fun visitTime(at: Instant?): String = if (at == null) "" else time.format(at)

    /** Where the request is now and who handles it: "Waiting 12.12 15:00, point · Olga". */
    private fun outcome(notice: RequestNotice): String {
        val number = notice.orderNumber
        val text = when (notice.status) {
            NEW -> return messages.get(Metadata.Staff.STATUS_NEW)
            IN_PROGRESS -> messages.get(Metadata.Staff.IN_PROGRESS)
            WAITING -> messages.get(Metadata.Staff.WAITING, visitTime(notice.visitAt), notice.visitPointName ?: "")
            DONE -> if (number == null) {
                messages.get(Metadata.Staff.DONE_PLAIN)
            } else {
                messages.get(Metadata.Staff.DONE, number)
            }
            else -> cancelled(notice.cancelReason)
        }
        val by = notice.takenBy ?: return text
        return messages.get(Metadata.Staff.BY, text, by)
    }

    private fun cancelled(reason: String?): String {
        if (reason == null) return messages.get(Metadata.Staff.CANCELLED_PLAIN)
        return messages.get(Metadata.Staff.CANCELLED, messages.get(Metadata.Staff.REASON_PREFIX + reason))
    }

    companion object {
        /** OrderStatus and RequestStatus names, as the events carry them. */
        const val ACCEPTED = "ACCEPTED"
        const val AWAITING_APPROVAL = "AWAITING_APPROVAL"
        const val READY = "READY"
        const val REFUSED = "REFUSED"
        const val ISSUED = "ISSUED"
        const val ISSUED_UNREPAIRED = "ISSUED_UNREPAIRED"
        const val NEW = "NEW"
        const val IN_PROGRESS = "IN_PROGRESS"
        const val DONE = "DONE"
        const val WAITING = "WAITING"
    }
}
