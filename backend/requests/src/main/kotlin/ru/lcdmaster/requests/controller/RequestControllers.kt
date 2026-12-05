package ru.lcdmaster.requests.controller

import ru.lcdmaster.requests.dto.*
import jakarta.servlet.http.HttpServletRequest
import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PatchMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import ru.lcdmaster.requests.entity.RequestStatus
import ru.lcdmaster.requests.service.RequestService
import ru.lcdmaster.common.Metadata as CommonMetadata
import java.util.UUID

@RestController
@RequestMapping("/api/v1/requests")
class PublicRequestController(private val requests: RequestService) {
    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    fun submit(@Valid @RequestBody form: RequestForm, req: HttpServletRequest) =
        requests.submit(form, req.remoteAddr ?: "unknown")
}

@RestController
@RequestMapping("/api/v1/admin/requests")
@PreAuthorize(CommonMetadata.Access.SELLER)
class AdminRequestController(private val requests: RequestService) {
    @GetMapping
    fun list(@RequestParam(required = false) status: RequestStatus?, @RequestParam(defaultValue = "0") page: Int) =
        requests.list(status, page)

    @PatchMapping("/{id}")
    fun change(@PathVariable id: UUID, @Valid @RequestBody body: StatusChange) =
        requests.changeStatus(id, body.status!!, body.version)
}
