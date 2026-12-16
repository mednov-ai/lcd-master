package ru.lcdmaster.requests

import io.mockk.every
import io.mockk.mockk
import java.time.Clock
import java.time.Instant
import java.time.ZoneOffset
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import ru.lcdmaster.common.error.ApiException
import ru.lcdmaster.requests.dto.TemplateForm
import ru.lcdmaster.requests.entity.MessageTemplate
import ru.lcdmaster.requests.entity.TemplateKind
import ru.lcdmaster.requests.repo.MessageTemplateRepository
import ru.lcdmaster.requests.service.Author
import ru.lcdmaster.requests.service.MessageTemplates
import ru.lcdmaster.requests.service.RequestActions
import ru.lcdmaster.common.Metadata as CommonMetadata

class MessageTemplatesTest {
    private val repo = mockk<MessageTemplateRepository>()
    private val actions = mockk<RequestActions>()
    private val clock = Clock.fixed(Instant.parse("2026-12-16T09:00:00Z"), ZoneOffset.UTC)
    private val templates = MessageTemplates(repo, actions, clock)
    private val ready = MessageTemplate(uid(1), TemplateKind.ORDER_READY, "Hello, {name}!")

    init {
        every { repo.findByKind(TemplateKind.ORDER_READY) } returns ready
        every { repo.saveAndFlush(ready) } returns ready
        every { actions.author("marat") } returns Author(uid(50), "Marat")
    }

    @Test
    fun `the administrator saves a text with known placeholders`() {
        val form = TemplateForm(" {name}, {model} is ready: {total} ", 0)
        val view = templates.save(TemplateKind.ORDER_READY, form, "marat")
        assertEquals("{name}, {model} is ready: {total}", view.body)
        assertEquals("Marat", ready.updatedByName)
        assertEquals(clock.instant(), ready.updatedAt)
    }

    @Test
    fun `an unknown placeholder is a field error and an old version a conflict`() {
        val typo = assertThrows<ApiException> {
            templates.save(TemplateKind.ORDER_READY, TemplateForm("Hi {nmae}", 0), "marat")
        }
        assertEquals(Metadata.Errors.TEMPLATE_TOKEN, typo.fields["body"])
        val stale = assertThrows<ApiException> {
            templates.save(TemplateKind.ORDER_READY, TemplateForm("Hi", 3), "marat")
        }
        assertEquals(CommonMetadata.Errors.STALE, stale.code)
        assertEquals("Hello, {name}!", ready.body)
    }
}
