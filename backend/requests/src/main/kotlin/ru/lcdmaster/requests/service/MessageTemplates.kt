package ru.lcdmaster.requests.service

import java.time.Clock
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.error.conflict
import ru.lcdmaster.common.error.fieldError
import ru.lcdmaster.common.error.notFound
import ru.lcdmaster.requests.Metadata
import ru.lcdmaster.requests.dto.TemplateForm
import ru.lcdmaster.requests.dto.TemplateView
import ru.lcdmaster.requests.entity.MessageTemplate
import ru.lcdmaster.requests.entity.TemplateKind
import ru.lcdmaster.requests.repo.MessageTemplateRepository
import ru.lcdmaster.common.Metadata as CommonMetadata

/** Messages to customers that the administrator edits (specs/client-contact); the browser fills them in. */
@Service
class MessageTemplates(
    private val templates: MessageTemplateRepository,
    private val actions: RequestActions,
    private val clock: Clock,
) {
    private val token = Regex(Metadata.Templates.TOKEN_PATTERN)

    @Transactional(readOnly = true)
    fun list(): List<TemplateView> = templates.findAllByOrderByKind().map { it.view() }

    @Transactional
    fun save(kind: TemplateKind, form: TemplateForm, username: String): TemplateView {
        val template = templates.findByKind(kind) ?: notFound(Metadata.Errors.TEMPLATE_NOT_FOUND)
        if (template.version != form.version!!) conflict(CommonMetadata.Errors.STALE)
        val body = form.body.trim()
        for (match in token.findAll(body)) {
            val name = match.groupValues[1]
            if (name !in Metadata.Templates.TOKENS) fieldError("body", Metadata.Errors.TEMPLATE_TOKEN, match.value)
        }
        template.body = body
        template.updatedAt = clock.instant()
        template.updatedByName = actions.author(username).name.take(Metadata.Limits.STAFF_NAME_MAX)
        return templates.saveAndFlush(template).view()
    }

    private fun MessageTemplate.view() = TemplateView(kind, body, version, updatedAt, updatedByName)
}
