package ru.lcdmaster.requests.controller

import ru.lcdmaster.requests.dto.*
import jakarta.servlet.http.HttpServletRequest
import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.Authentication
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import ru.lcdmaster.requests.entity.RequestStatus
import ru.lcdmaster.requests.service.RequestActions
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
class AdminRequestController(private val requests: RequestService, private val actions: RequestActions) {
    @GetMapping
    fun list(@RequestParam(required = false) status: RequestStatus?, @RequestParam(defaultValue = "0") page: Int) =
        requests.list(status, page)

    @PostMapping("/{id}/take")
    fun take(@PathVariable id: UUID, @Valid @RequestBody body: VersionForm, a: Authentication) =
        requests.view(actions.take(id, body.version!!, a.name))

    @PostMapping("/{id}/visit")
    fun visit(@PathVariable id: UUID, @Valid @RequestBody body: VisitForm, a: Authentication) =
        requests.view(actions.visit(id, body, a.name))

    @PostMapping("/{id}/cancel")
    fun cancel(@PathVariable id: UUID, @Valid @RequestBody body: CancelForm, a: Authentication) =
        requests.view(actions.cancel(id, body, a.name))

    @PostMapping("/{id}/reopen")
    fun reopen(@PathVariable id: UUID, @Valid @RequestBody body: VersionForm, a: Authentication) =
        requests.view(actions.reopen(id, body.version!!, a.name))

    @GetMapping("/{id}/events")
    fun events(@PathVariable id: UUID) = actions.history(id)

    @PostMapping("/{id}/notes") @ResponseStatus(HttpStatus.CREATED)
    fun note(@PathVariable id: UUID, @Valid @RequestBody body: NoteForm, a: Authentication) =
        actions.note(id, body.text, a.name)
}
