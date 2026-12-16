package ru.lcdmaster.orders.service

import jakarta.persistence.criteria.CriteriaBuilder
import jakarta.persistence.criteria.CriteriaQuery
import jakarta.persistence.criteria.Predicate
import jakarta.persistence.criteria.Root
import java.time.Instant
import java.util.UUID
import org.springframework.data.jpa.domain.Specification
import ru.lcdmaster.orders.Metadata
import ru.lcdmaster.orders.entity.Customer
import ru.lcdmaster.orders.entity.OrderStatus
import ru.lcdmaster.orders.entity.RepairOrder

/**
 * Filters of the order list. [onlyFor] limits a master to his own orders and orders without a master.
 * [overdueAt] keeps orders still in repair whose due time is before it.
 */
data class OrderFilter(
    val status: OrderStatus? = null,
    val masterId: UUID? = null,
    val withoutMaster: Boolean = false,
    val pointId: UUID? = null,
    val query: String? = null,
    val onlyFor: UUID? = null,
    val overdueAt: Instant? = null,
)

/** Order list query: filters by status, master and point, search by number, phone, IMEI and device. */
class OrderListSpec(private val filter: OrderFilter) : Specification<RepairOrder> {
    override fun toPredicate(root: Root<RepairOrder>, query: CriteriaQuery<*>, cb: CriteriaBuilder): Predicate {
        val all = mutableListOf<Predicate>()
        val master = root.get<UUID>("masterId")
        val status = filter.status
        if (status != null) all.add(cb.equal(root.get<OrderStatus>("status"), status))
        val masterId = filter.masterId
        if (masterId != null) all.add(cb.equal(master, masterId))
        if (filter.withoutMaster) all.add(cb.isNull(master))
        val pointId = filter.pointId
        if (pointId != null) all.add(cb.equal(root.get<Any>("point").get<UUID>("id"), pointId))
        val onlyFor = filter.onlyFor
        if (onlyFor != null) all.add(cb.or(cb.equal(master, onlyFor), cb.isNull(master)))
        val overdueAt = filter.overdueAt
        if (overdueAt != null) all.add(overdue(root, cb, overdueAt))
        val text = filter.query?.trim()
        if (!text.isNullOrEmpty()) all.add(search(root, cb, text))
        return cb.and(*all.toTypedArray())
    }

    private fun overdue(root: Root<RepairOrder>, cb: CriteriaBuilder, at: Instant): Predicate {
        val due = cb.lessThan(root.get<Instant>("dueAt"), at)
        val inWork = root.get<OrderStatus>("status").`in`(OrderStatus.WORK)
        return cb.and(due, inWork)
    }

    private fun search(root: Root<RepairOrder>, cb: CriteriaBuilder, text: String): Predicate {
        val words = "%" + escape(text.lowercase()) + "%"
        val any = mutableListOf<Predicate>()
        any.add(cb.like(cb.lower(root.get("number")), words, ESCAPE))
        any.add(cb.like(cb.lower(root.get("deviceName")), words, ESCAPE))
        any.add(cb.like(cb.lower(root.get("imei")), words, ESCAPE))
        val digits = phoneDigits(text)
        if (digits != null) {
            val phone = root.get<Customer>("customer").get<String>("phone")
            any.add(cb.like(phone, "%$digits%"))
        }
        return cb.or(*any.toTypedArray())
    }

    /** Digits of a phone typed in any form; a leading 8 of a full number becomes 7, as in the stored +7 form. */
    private fun phoneDigits(text: String): String? {
        val digits = text.filter { it.isDigit() }
        if (digits.length < Metadata.Search.PHONE_MIN_DIGITS) return null
        if (digits.length == FULL_PHONE && digits.startsWith("8")) return "7" + digits.substring(1)
        return digits
    }

    private fun escape(text: String): String =
        text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")

    private companion object {
        const val ESCAPE = '\\'
        const val FULL_PHONE = ru.lcdmaster.common.Metadata.Phone.FULL_LENGTH
    }
}
