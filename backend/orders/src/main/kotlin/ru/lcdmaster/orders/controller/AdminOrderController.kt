package ru.lcdmaster.orders.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.Authentication
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import ru.lcdmaster.orders.dto.OrderCreate
import ru.lcdmaster.orders.dto.MasterChange
import ru.lcdmaster.orders.dto.OrderVersion
import ru.lcdmaster.orders.dto.PhoneQuery
import ru.lcdmaster.orders.dto.StatusChange
import ru.lcdmaster.orders.service.OrderMasterService
import ru.lcdmaster.orders.service.OrderService
import ru.lcdmaster.orders.service.OrderStatusService
import ru.lcdmaster.common.Metadata as CommonMetadata

@RestController
@RequestMapping("/api/v1/admin")
class AdminOrderController(
    private val orders: OrderService,
    private val statuses: OrderStatusService,
    private val masters: OrderMasterService,
) {
    @GetMapping("/points")
    @PreAuthorize(CommonMetadata.Access.STAFF)
    fun points() = orders.points()

    /** POST, not GET: the phone stays out of URLs and access logs. */
    @PostMapping("/customers/lookup")
    @PreAuthorize(CommonMetadata.Access.SELLER)
    fun lookup(@Valid @RequestBody body: PhoneQuery) = orders.lookup(body.phone)

    @PostMapping("/orders")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize(CommonMetadata.Access.SELLER)
    fun create(@Valid @RequestBody form: OrderCreate, auth: Authentication) = orders.create(form, auth.name)

    @GetMapping("/orders/{id}")
    @PreAuthorize(CommonMetadata.Access.STAFF)
    fun get(@PathVariable id: UUID, auth: Authentication) = orders.get(id, auth.name)

    /** Masters set only the repair statuses; the service checks it by the employee's roles. */
    @PostMapping("/orders/{id}/status")
    @PreAuthorize(CommonMetadata.Access.STAFF)
    fun status(@PathVariable id: UUID, @Valid @RequestBody body: StatusChange, auth: Authentication) =
        statuses.change(id, body, auth.name)

    @GetMapping("/masters")
    @PreAuthorize(CommonMetadata.Access.STAFF)
    fun masters() = masters.masters()

    @PostMapping("/orders/{id}/take")
    @PreAuthorize(CommonMetadata.Access.MASTER)
    fun take(@PathVariable id: UUID, @Valid @RequestBody body: OrderVersion, auth: Authentication) =
        masters.take(id, body.version, auth.name)

    @PutMapping("/orders/{id}/master")
    @PreAuthorize(CommonMetadata.Access.SELLER)
    fun master(@PathVariable id: UUID, @Valid @RequestBody body: MasterChange, auth: Authentication) =
        masters.change(id, body, auth.name)
}
