package ru.lcdmaster.orders.service

import java.time.Clock
import org.springframework.data.domain.PageRequest
import org.springframework.data.domain.Sort
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.orders.Metadata
import ru.lcdmaster.orders.dto.OrderPage
import ru.lcdmaster.orders.repo.RepairOrderRepository

/** Order list for the admin: newest first, page by page; a master sees his orders and free ones. */
@Service
class OrderListService(
    private val orders: RepairOrderRepository,
    private val access: OrderAccess,
    private val clock: Clock,
) {
    /** [overdue] keeps orders still in repair whose due time has passed (specs/repair-orders). */
    @Transactional(readOnly = true)
    fun list(filter: OrderFilter, overdue: Boolean, page: Int, size: Int, username: String): OrderPage {
        var scoped = access.scoped(filter, access.actor(username))
        if (overdue) scoped = scoped.copy(overdueAt = clock.instant())
        val newest = Sort.by(Sort.Direction.DESC, "createdAt")
        val pageable = PageRequest.of(page.coerceAtLeast(0), size.coerceIn(1, Metadata.Limits.MAX_PAGE_SIZE), newest)
        val found = orders.findAll(OrderListSpec(scoped), pageable)
        val ids = found.content.map { it.id!! }
        if (ids.isEmpty()) return OrderPage(emptyList(), found.number, found.totalPages, found.totalElements)
        val byId = orders.findAllWithDetailsByIdIn(ids).associateBy { it.id }
        val rows = ids.map { byId.getValue(it).row() }
        return OrderPage(rows, found.number, found.totalPages, found.totalElements)
    }
}
