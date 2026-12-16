package ru.lcdmaster.orders.service

import jakarta.persistence.EntityManager
import java.time.Clock
import org.springframework.data.jpa.domain.Specification
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.orders.dto.OrderCounts
import ru.lcdmaster.orders.entity.OrderStatus
import ru.lcdmaster.orders.entity.RepairOrder
import ru.lcdmaster.orders.repo.RepairOrderRepository

/** Numbers of the quick filters and of every status for the order list, with the same search and point. */
@Service
class OrderCountService(
    private val orders: RepairOrderRepository,
    private val access: OrderAccess,
    private val entities: EntityManager,
    private val clock: Clock,
) {
    @Transactional(readOnly = true)
    fun counts(base: OrderFilter, username: String): OrderCounts {
        val actor = access.actor(username)
        val scoped = access.scoped(base, actor)
        val all = count(scoped)
        var mine = 0L
        if (OrderAccess.isMaster(actor)) mine = count(scoped.copy(masterId = actor.id))
        val free = count(scoped.copy(withoutMaster = true))
        val overdue = count(scoped.copy(overdueAt = clock.instant()))
        return OrderCounts(all, mine, free, overdue, byStatus(scoped))
    }

    private fun count(filter: OrderFilter): Long = orders.count(OrderListSpec(filter))

    /** One grouped Criteria query; a status without orders has 0. */
    private fun byStatus(filter: OrderFilter): Map<OrderStatus, Long> {
        val cb = entities.criteriaBuilder
        val query = cb.createTupleQuery()
        val root = query.from(RepairOrder::class.java)
        val status = root.get<OrderStatus>("status")
        val spec: Specification<RepairOrder> = OrderListSpec(filter)
        query.multiselect(status, cb.count(root))
        query.where(spec.toPredicate(root, query, cb))
        query.groupBy(status)
        val result = LinkedHashMap<OrderStatus, Long>()
        for (each in OrderStatus.entries) result[each] = 0
        for (row in entities.createQuery(query).resultList) {
            result[row.get(0, OrderStatus::class.java)] = (row.get(1) as Number).toLong()
        }
        return result
    }
}
