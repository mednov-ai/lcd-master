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
import org.springframework.web.bind.annotation.PutMapping
import ru.lcdmaster.requests.entity.TemplateKind
import ru.lcdmaster.requests.service.ManualRequests
import ru.lcdmaster.requests.service.MessageTemplates
import ru.lcdmaster.requests.service.RequestActions
import ru.lcdmaster.requests.service.RequestContacts
import ru.lcdmaster.requests.service.RequestService
import ru.lcdmaster.requests.service.RequestWatch
import ru.lcdmaster.requests.service.ResponseSpeedReport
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
class AdminRequestController(
    private val requests: RequestService,
    private val actions: RequestActions,
    private val manual: ManualRequests,
) {
    @GetMapping
    fun list(@RequestParam(required = false) status: RequestStatus?, @RequestParam(defaultValue = "0") page: Int) =
        requests.list(status, page)

    /** A request for a customer who called, wrote or came in; it is taken by its author at once. */
    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    fun create(@Valid @RequestBody form: ManualRequestForm, a: Authentication) = manual.create(form, a.name)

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

/** Contact with the customer and requests that wait for it (specs/client-contact, specs/response-speed). */
@RestController
@RequestMapping("/api/v1/admin/requests")
@PreAuthorize(CommonMetadata.Access.SELLER)
class RequestContactController(private val contacts: RequestContacts, private val watch: RequestWatch) {
    /** A contact button was pressed; a new request is taken for this employee. */
    @PostMapping("/{id}/contact")
    fun contact(@PathVariable id: UUID, @Valid @RequestBody body: ContactForm, a: Authentication) =
        contacts.contact(id, body.channel!!, a.name)

    @PostMapping("/{id}/contact-channel")
    fun channel(@PathVariable id: UUID, @Valid @RequestBody body: ChannelForm) =
        contacts.channel(id, body.channel, body.version!!)

    @GetMapping("/waiting")
    fun waiting() = watch.waiting()

    @GetMapping("/reminders")
    fun reminders() = watch.reminders()

    @GetMapping("/counts")
    fun counts() = watch.counts()
}

/** How fast staff answer requests: for the administrator only (specs/response-speed). */
@RestController
@RequestMapping("/api/v1/admin/requests/response-speed")
@PreAuthorize(CommonMetadata.Access.ADMIN)
class ResponseSpeedController(private val report: ResponseSpeedReport) {
    @GetMapping
    fun report(@RequestParam(defaultValue = "WEEK") period: SpeedPeriod) = report.report(period)
}

/** Messages to customers: every employee reads them, the administrator edits (specs/client-contact). */
@RestController
@RequestMapping("/api/v1/admin/message-templates")
class MessageTemplateController(private val templates: MessageTemplates) {
    @GetMapping
    @PreAuthorize(CommonMetadata.Access.STAFF)
    fun list() = templates.list()

    @PutMapping("/{kind}")
    @PreAuthorize(CommonMetadata.Access.ADMIN)
    fun save(@PathVariable kind: TemplateKind, @Valid @RequestBody form: TemplateForm, a: Authentication) =
        templates.save(kind, form, a.name)
}
