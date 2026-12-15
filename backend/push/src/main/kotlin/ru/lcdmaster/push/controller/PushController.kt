package ru.lcdmaster.push.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.Authentication
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestHeader
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import ru.lcdmaster.common.contract.StaffDirectory
import ru.lcdmaster.common.error.notFound
import ru.lcdmaster.push.dto.PushSubscriptionForm
import ru.lcdmaster.push.service.PushDevices
import ru.lcdmaster.common.Metadata as CommonMetadata

/** Browser notifications of the signed-in seller or administrator about new requests (specs/staff-web-push). */
@RestController
@RequestMapping("/api/v1/admin/push")
class PushController(private val devices: PushDevices, private val staff: StaffDirectory) {
    @GetMapping
    @PreAuthorize(CommonMetadata.Access.SELLER)
    fun status(a: Authentication) = devices.status(account(a))

    /** The User-Agent only names the device and is not stored or logged as such. */
    @PostMapping("/devices")
    @PreAuthorize(CommonMetadata.Access.SELLER)
    @ResponseStatus(HttpStatus.CREATED)
    fun enable(
        a: Authentication,
        @Valid @RequestBody form: PushSubscriptionForm,
        @RequestHeader(HttpHeaders.USER_AGENT, required = false) userAgent: String?,
    ) = devices.enable(account(a), form, userAgent)

    @DeleteMapping("/devices/{id}")
    @PreAuthorize(CommonMetadata.Access.SELLER)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun remove(a: Authentication, @PathVariable id: UUID) = devices.remove(account(a), id)

    @PostMapping("/test")
    @PreAuthorize(CommonMetadata.Access.SELLER)
    fun test(a: Authentication) = devices.test(account(a))

    private fun account(a: Authentication): UUID = staff.byUsername(a.name)?.id ?: notFound()
}
