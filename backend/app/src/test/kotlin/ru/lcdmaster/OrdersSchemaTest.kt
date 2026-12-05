package ru.lcdmaster

import java.time.Instant
import java.util.UUID
import java.util.concurrent.Callable
import java.util.concurrent.CyclicBarrier
import java.util.concurrent.Executors
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.transaction.support.TransactionTemplate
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
    @Autowired lateinit var tx: TransactionTemplate

    @Test
    fun `both shop points are seeded in order`() {
        val names = points.findAllByOrderByPosition().map { it.position }
        assertEquals(listOf(1, 2), names)
    }

    @Test
    fun `parallel orders get distinct consecutive numbers`() {
        val customer = customers.save(Customer("+79990000001", null, Instant.now()))
        val point = points.findAllByOrderByPosition().first()
        val threads = 8
        val barrier = CyclicBarrier(threads)
        val create = Callable {
            barrier.await()
            tx.execute {
                val order = RepairOrder(
                    UUID.randomUUID().toString().take(22), customer, point, null, "Device", "Problem",
                    Instant.now(), "test",
                )
                orders.saveAndFlush(order).number!!
            }!!
        }
        val pool = Executors.newFixedThreadPool(threads)
        val numbers = pool.invokeAll(List(threads) { create }).map { it.get() }.sorted()
        pool.shutdown()
        assertEquals(threads, numbers.toSet().size)
        assertEquals((numbers.first()..numbers.last()).toList(), numbers)
    }
}
