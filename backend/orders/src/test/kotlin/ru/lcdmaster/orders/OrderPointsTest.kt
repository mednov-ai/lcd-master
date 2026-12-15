package ru.lcdmaster.orders

import io.mockk.every
import io.mockk.mockk
import java.util.Optional
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import ru.lcdmaster.orders.entity.ShopPoint
import ru.lcdmaster.orders.repo.ShopPointRepository
import ru.lcdmaster.orders.service.OrderPoints

class OrderPointsTest {
    @Test
    fun `the name of a known point, null for an unknown one`() {
        val repo = mockk<ShopPointRepository>()
        every { repo.findById(uid(1)) } returns Optional.of(ShopPoint("Sovkhoznaya 18", "Khimki", null, 1))
        every { repo.findById(uid(2)) } returns Optional.empty()
        val points = OrderPoints(repo)
        assertEquals("Sovkhoznaya 18", points.name(uid(1)))
        assertNull(points.name(uid(2)))
    }
}
