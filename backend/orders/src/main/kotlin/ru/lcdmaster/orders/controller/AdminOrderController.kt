package ru.lcdmaster.orders.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.Authentication
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import ru.lcdmaster.orders.Metadata
import ru.lcdmaster.orders.dto.OrderCreate
import ru.lcdmaster.orders.dto.OrderPage
import ru.lcdmaster.orders.dto.PhoneQuery
import ru.lcdmaster.orders.entity.OrderStatus
import ru.lcdmaster.orders.dto.OrderChannelForm
import ru.lcdmaster.orders.dto.OrderContactForm
import ru.lcdmaster.orders.service.OrderContacts
import ru.lcdmaster.orders.service.OrderFilter
import ru.lcdmaster.orders.service.OrderListService
import ru.lcdmaster.orders.service.OrderService
import ru.lcdmaster.common.Metadata as CommonMetadata

/** Accepting orders and reading them. */
@RestController
@RequestMapping("/api/v1/admin")
class AdminOrderController(
    private val orders: OrderService,
    private val lists: OrderListService,
    private val contacts: OrderContacts,
) {
    /** "Mine" is masterId of the signed-in master; [free] shows orders without a master. */
    @GetMapping("/orders")
    @PreAuthorize(CommonMetadata.Access.STAFF)
    @Suppress("LongParameterList")
    fun list(
        @RequestParam(required = false) status: OrderStatus?,
        @RequestParam(required = false) masterId: UUID?,
        @RequestParam(defaultValue = "false") free: Boolean,
        @RequestParam(required = false) pointId: UUID?,
        @RequestParam(required = false) q: String?,
        @RequestParam(defaultValue = "false") overdue: Boolean,
        @RequestParam(defaultValue = "0") page: Int,
        auth: Authentication,
    ): OrderPage {
        val filter = OrderFilter(status, masterId, free, pointId, q)
        return lists.list(filter, overdue, page, Metadata.Limits.PAGE_SIZE, auth.name)
    }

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

    /** A contact button at the customer was pressed: a history record, the order itself does not change. */
    @PostMapping("/orders/{id}/contact")
    @PreAuthorize(CommonMetadata.Access.STAFF)
    fun contact(@PathVariable id: UUID, @Valid @RequestBody body: OrderContactForm, auth: Authentication) =
        contacts.contact(id, body.channel!!, auth.name)

    @PostMapping("/orders/{id}/contact-channel")
    @PreAuthorize(CommonMetadata.Access.STAFF)
    fun channel(@PathVariable id: UUID, @Valid @RequestBody body: OrderChannelForm, auth: Authentication) =
        contacts.channel(id, body.channel, body.version!!, auth.name)

    /** Ready and not collected, waiting for approval: customers it is time to remind. */
    @GetMapping("/orders/reminders")
    @PreAuthorize(CommonMetadata.Access.SELLER)
    fun reminders() = contacts.reminders()

    /** Old tracking link stops working at once. */
    @PostMapping("/orders/{id}/tracking-code")
    @PreAuthorize(CommonMetadata.Access.ADMIN)
    fun reissueCode(@PathVariable id: UUID, auth: Authentication) = orders.reissueCode(id, auth.name)
}
