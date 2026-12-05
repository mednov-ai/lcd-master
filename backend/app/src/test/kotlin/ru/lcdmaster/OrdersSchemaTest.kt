package ru.lcdmaster

import java.time.Instant
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.dao.DataIntegrityViolationException
import ru.lcdmaster.orders.entity.Customer
import ru.lcdmaster.orders.entity.RepairOrder
import ru.lcdmaster.orders.repo.CustomerRepository
import ru.lcdmaster.orders.repo.RepairOrderRepository
import ru.lcdmaster.orders.repo.ShopPointRepository
import ru.lcdmaster.support.IntegrationTest

/** Changelog 007 builds the order tables from scratch; Hibernate validates them on start-up. */
class OrdersSchemaTest : IntegrationTest() {
    @Autowired lateinit var points: ShopPointRepository
    @Autowired lateinit var customers: CustomerRepository
    @Autowired lateinit var orders: RepairOrderRepository

    private fun order(number: String, code: String): RepairOrder {
        val customer = customers.findByPhone("+79990000001")
            ?: customers.save(Customer("+79990000001", null, Instant.now()))
        val point = points.findAllByOrderByPosition().first()
        return RepairOrder(number, code, customer, point, null, "Device", "Problem", Instant.now(), "test")
    }

    @Test
    fun `both shop points are seeded in order`() {
        assertEquals(listOf(1, 2), points.findAllByOrderByPosition().map { it.position })
    }

    @Test
    fun `keys are time-ordered UUIDs`() {
        val saved = orders.saveAndFlush(order("T-KEY-01", "code-key-01"))
        assertEquals(7, saved.id!!.version())
        assertEquals(7, saved.customer.id!!.version())
    }

    @Test
    fun `a repeated number is rejected by the unique index`() {
        orders.saveAndFlush(order("T-SAME-01", "code-same-01"))
        assertThrows<DataIntegrityViolationException> { orders.saveAndFlush(order("T-SAME-01", "code-same-02")) }
    }
}
