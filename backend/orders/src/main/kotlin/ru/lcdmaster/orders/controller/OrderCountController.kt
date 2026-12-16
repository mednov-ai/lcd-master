package ru.lcdmaster.orders.controller

import java.util.UUID
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.Authentication
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import ru.lcdmaster.orders.service.OrderCountService
import ru.lcdmaster.orders.service.OrderFilter
import ru.lcdmaster.common.Metadata as CommonMetadata

/** Numbers of the order list pills and status groups; the search and the point are those of the list. */
@RestController
@RequestMapping("/api/v1/admin/orders")
class OrderCountController(private val counts: OrderCountService) {
    @GetMapping("/counts")
    @PreAuthorize(CommonMetadata.Access.STAFF)
    fun counts(
        @RequestParam(required = false) pointId: UUID?,
        @RequestParam(required = false) q: String?,
        auth: Authentication,
    ) = counts.counts(OrderFilter(pointId = pointId, query = q), auth.name)
}
