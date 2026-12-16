package ru.lcdmaster.orders.repo

import java.time.Instant
import java.util.UUID
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.JpaSpecificationExecutor
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import ru.lcdmaster.orders.entity.Customer
import ru.lcdmaster.orders.entity.OrderEvent
import ru.lcdmaster.orders.entity.OrderStatus
import ru.lcdmaster.orders.entity.OrderWord
import ru.lcdmaster.orders.entity.RepairOrder
import ru.lcdmaster.orders.entity.RepairOrderItem
import ru.lcdmaster.orders.entity.ShopPoint

interface ShopPointRepository : JpaRepository<ShopPoint, UUID> {
    fun findAllByOrderByPosition(): List<ShopPoint>
}

interface CustomerRepository : JpaRepository<Customer, UUID> {
    fun findByPhone(phone: String): Customer?
}

interface RepairOrderRepository : JpaRepository<RepairOrder, UUID>, JpaSpecificationExecutor<RepairOrder> {
    @EntityGraph(attributePaths = ["customer", "point", "items"])
    fun findWithDetailsById(id: UUID): RepairOrder?

    @EntityGraph(attributePaths = ["point", "items"])
    fun findByTrackingCode(code: String): RepairOrder?

    @EntityGraph(attributePaths = ["point"])
    fun findAllByCustomerIdOrderByCreatedAtDesc(customerId: UUID, pageable: Pageable): List<RepairOrder>

    /** Second step of the list: the page rows with what the list shows, in one query. */
    @EntityGraph(attributePaths = ["customer", "point", "items"])
    fun findAllWithDetailsByIdIn(ids: Collection<UUID>): List<RepairOrder>

    fun existsByTrackingCode(code: String): Boolean

    /** Orders of a phone for the mini app, newest first. */
    fun findAllByCustomerPhoneOrderByCreatedAtDesc(phone: String, pageable: Pageable): List<RepairOrder>

    fun findAllByTrackingCodeIn(codes: Collection<String>): List<RepairOrder>

    fun existsByNumber(number: String): Boolean

    /** In [status] since before [before] and not contacted since then: time to remind the customer. */
    @Query(
        "select o.id from RepairOrder o where o.status = :status and o.statusChangedAt < :before " +
            "and (o.lastContactAt is null or o.lastContactAt < :before) order by o.statusChangedAt",
    )
    fun silentIds(
        @Param("status") status: OrderStatus,
        @Param("before") before: Instant,
        pageable: Pageable,
    ): List<UUID>
}

interface RepairOrderItemRepository : JpaRepository<RepairOrderItem, UUID> {
    fun existsByServiceId(serviceId: UUID): Boolean
}

interface OrderEventRepository : JpaRepository<OrderEvent, UUID> {
    fun findAllByOrderIdOrderByCreatedAtAscIdAsc(orderId: UUID): List<OrderEvent>
}

interface OrderWordRepository : JpaRepository<OrderWord, String>
