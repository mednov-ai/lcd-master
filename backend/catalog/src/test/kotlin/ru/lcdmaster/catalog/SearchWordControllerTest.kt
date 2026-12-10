package ru.lcdmaster.catalog

import com.ninjasquad.springmockk.MockkBean
import io.mockk.verify
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest
import org.springframework.context.annotation.Import
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.put
import ru.lcdmaster.catalog.controller.SearchWordController
import ru.lcdmaster.catalog.service.SearchWordService
import ru.lcdmaster.common.service.Messages

/** Checks of a spellings edit are annotations on the DTO, also on every element of the list. */
@Import(Messages::class)
@WebMvcTest(SearchWordController::class)
@AutoConfigureMockMvc(addFilters = false)
class SearchWordControllerTest(@Autowired val mvc: MockMvc) {
    @MockkBean(relaxed = true) lateinit var words: SearchWordService

    private fun putSpellings(json: String) = mvc.put("/api/v1/admin/search-words/${uid(1)}") {
        contentType = MediaType.APPLICATION_JSON
        content = json
    }

    @Test
    fun `a Latin spelling is refused at its place in the list`() {
        putSpellings("""{"spellings": ["$NAFING", "nafing"], "version": 0}""").andExpect {
            status { isBadRequest() }
            jsonPath("$.fields['spellings[1]']") { exists() }
        }
        verify(exactly = 0) { words.update(any(), any()) }
    }

    @Test
    fun `a too long spelling, no spellings and no version are refused`() {
        val long = NAFING.repeat(Metadata.Search.SPELLING_MAX)
        putSpellings("""{"spellings": ["$long"], "version": 0}""").andExpect { status { isBadRequest() } }
        putSpellings("""{"spellings": [], "version": 0}""").andExpect {
            status { isBadRequest() }
            jsonPath("$.fields.spellings") { exists() }
        }
        putSpellings("""{"spellings": ["$NAFING"]}""").andExpect {
            status { isBadRequest() }
            jsonPath("$.fields.version") { exists() }
        }
    }

    @Test
    fun `Russian letters, a space and a hyphen pass`() {
        putSpellings("""{"spellings": ["$NAFING", "$NAFING-$NAFING $NAFING"], "version": 0}""").andExpect {
            status { isOk() }
        }
        verify { words.update(uid(1), any()) }
    }

    private companion object {
        const val NAFING = "\u043d\u0430\u0444\u0438\u043d\u0433"
    }
}
