package ru.lcdmaster.orders.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.contract.ServicePoints
import ru.lcdmaster.orders.repo.ShopPointRepository

/** Point names for other modules: the visit point of a repair request. */
@Service
class OrderPoints(private val points: ShopPointRepository) : ServicePoints {
    @Transactional(readOnly = true)
    override fun name(pointId: UUID): String? = points.findById(pointId).orElse(null)?.name
}
