package ru.lcdmaster.orders.repo

import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.JpaSpecificationExecutor
import ru.lcdmaster.orders.entity.Customer
import ru.lcdmaster.orders.entity.OrderEvent
import ru.lcdmaster.orders.entity.RepairOrder
import ru.lcdmaster.orders.entity.RepairOrderItem
import ru.lcdmaster.orders.entity.ShopPoint

interface ShopPointRepository : JpaRepository<ShopPoint, Long> {
    fun findAllByOrderByPosition(): List<ShopPoint>
}

interface CustomerRepository : JpaRepository<Customer, Long> {
    fun findByPhone(phone: String): Customer?
}

interface RepairOrderRepository : JpaRepository<RepairOrder, Long>, JpaSpecificationExecutor<RepairOrder> {
    @EntityGraph(attributePaths = ["customer", "point", "items"])
    fun findWithDetailsById(id: Long): RepairOrder?

    @EntityGraph(attributePaths = ["point", "items"])
    fun findByTrackingCode(code: String): RepairOrder?

    @EntityGraph(attributePaths = ["point"])
    fun findAllByCustomerIdOrderByCreatedAtDesc(customerId: Long, pageable: Pageable): List<RepairOrder>

    fun existsByTrackingCode(code: String): Boolean
}

interface RepairOrderItemRepository : JpaRepository<RepairOrderItem, Long> {
    fun existsByServiceId(serviceId: Long): Boolean
}

interface OrderEventRepository : JpaRepository<OrderEvent, Long> {
    fun findAllByOrderIdOrderByCreatedAtAscIdAsc(orderId: Long): List<OrderEvent>
}
