package ru.lcdmaster.requests

import java.time.Instant
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import ru.lcdmaster.dto.ContactChannel
import ru.lcdmaster.requests.entity.RepairRequest
import ru.lcdmaster.requests.service.Author
import ru.lcdmaster.requests.service.RequestResponses

class RequestResponsesTest {
    @Test
    fun `the first response is written once and never changed`() {
        val created = Instant.parse("2026-12-16T09:00:00Z")
        val request = RepairRequest("+79161234567", null, null, null, null, created)
        val responses = RequestResponses()
        responses.mark(request, Author(uid(50), "Marat"), ContactChannel.WHATSAPP, created.plusSeconds(420))
        responses.mark(request, Author(uid(51), "Irina"), ContactChannel.PHONE, created.plusSeconds(900))
        assertEquals(created.plusSeconds(420), request.firstResponseAt)
        assertEquals(uid(50), request.firstResponseById)
        assertEquals("Marat", request.firstResponseByName)
        assertEquals(ContactChannel.WHATSAPP, request.firstResponseChannel)
    }
}
