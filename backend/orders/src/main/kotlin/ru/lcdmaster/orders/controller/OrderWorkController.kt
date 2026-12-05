package ru.lcdmaster.orders.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.Authentication
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import ru.lcdmaster.orders.dto.DiagnosisChange
import ru.lcdmaster.orders.dto.ItemAdd
import ru.lcdmaster.orders.dto.ItemPrice
import ru.lcdmaster.orders.dto.OrderVersion
import ru.lcdmaster.orders.service.OrderWorkService
import ru.lcdmaster.common.Metadata as CommonMetadata

/** Diagnosis, works, prices and the customer's approval. */
@RestController
@RequestMapping("/api/v1/admin")
class OrderWorkController(private val works: OrderWorkService) {
    @PutMapping("/orders/{id}/diagnosis")
    @PreAuthorize(CommonMetadata.Access.STAFF)
    fun diagnosis(@PathVariable id: UUID, @Valid @RequestBody body: DiagnosisChange, auth: Authentication) =
        works.diagnosis(id, body, auth.name)

    @PostMapping("/orders/{id}/items")
    @PreAuthorize(CommonMetadata.Access.STAFF)
    fun addItem(@PathVariable id: UUID, @Valid @RequestBody body: ItemAdd, auth: Authentication) =
        works.add(id, body, auth.name)

    @PutMapping("/orders/{id}/items/{itemId}")
    @PreAuthorize(CommonMetadata.Access.STAFF)
    fun itemPrice(
        @PathVariable id: UUID,
        @PathVariable itemId: UUID,
        @Valid @RequestBody body: ItemPrice,
        auth: Authentication,
    ) = works.price(id, itemId, body, auth.name)

    @DeleteMapping("/orders/{id}/items/{itemId}")
    @PreAuthorize(CommonMetadata.Access.STAFF)
    fun removeItem(
        @PathVariable id: UUID,
        @PathVariable itemId: UUID,
        @RequestParam(required = false) version: Long?,
        auth: Authentication,
    ) = works.remove(id, itemId, version, auth.name)

    /** "The customer agrees" is the seller's job: he talks to the customer. */
    @PostMapping("/orders/{id}/agree")
    @PreAuthorize(CommonMetadata.Access.SELLER)
    fun agree(@PathVariable id: UUID, @Valid @RequestBody body: OrderVersion, auth: Authentication) =
        works.agree(id, body, auth.name)
}
