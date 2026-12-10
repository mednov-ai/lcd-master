package ru.lcdmaster.catalog

import io.mockk.every
import io.mockk.mockk
import io.mockk.slot
import io.mockk.verify
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.http.HttpStatus
import ru.lcdmaster.catalog.dto.SearchWordInput
import ru.lcdmaster.catalog.entity.Brand
import ru.lcdmaster.catalog.entity.DeviceModel
import ru.lcdmaster.catalog.entity.SearchWord
import ru.lcdmaster.catalog.repo.BrandRepository
import ru.lcdmaster.catalog.repo.DeviceModelRepository
import ru.lcdmaster.catalog.repo.SearchWordRepository
import ru.lcdmaster.catalog.service.SearchWordService
import ru.lcdmaster.catalog.service.SpellingRules
import ru.lcdmaster.common.entity.DeviceType
import ru.lcdmaster.common.error.ApiException
import tools.jackson.databind.json.JsonMapper
import tools.jackson.module.kotlin.KotlinModule
import java.util.Optional
import java.util.UUID

/** Search spellings: new words on save, the rebuild at start, the administrator's edits (specs/catalog-admin). */
class SearchWordServiceTest {
    private val words = mockk<SearchWordRepository>(relaxed = true)
    private val brands = mockk<BrandRepository>(relaxed = true)
    private val models = mockk<DeviceModelRepository>(relaxed = true)
    private val rules = SpellingRules(JsonMapper.builder().addModule(KotlinModule.Builder().build()).build())
    private val service = SearchWordService(words, brands, models, rules)

    init {
        every { words.save(any<SearchWord>()) } answers { firstArg() }
        every { words.saveAndFlush(any<SearchWord>()) } answers { firstArg() }
    }

    private fun row(word: String, spellings: List<String>, edited: Boolean = false) =
        SearchWord(word, spellings, edited).apply { id = UUID.randomUUID() }

    private fun catalog(brandName: String, modelName: String) {
        val brand = Brand(brandName)
        every { brands.findAll() } returns listOf(brand)
        every { models.findAllWithAliasesBy() } returns listOf(DeviceModel(brand, DeviceType.PHONE, modelName, "x"))
    }

    @Test
    fun `refresh adds only the words the table does not have`() {
        val infinix = row("infinix", listOf("\u0438\u043d\u0444\u0438\u043d\u0438\u043a\u0441"))
        every { words.findAllByWordIn(any()) } returns listOf(infinix)
        val saved = mutableListOf<SearchWord>()
        every { words.save(capture(saved)) } answers { firstArg() }

        service.refresh(listOf("Infinix", "Hot 30"))

        assertEquals(listOf("hot"), saved.map { it.word })
        assertTrue("\u0445\u043e\u0442" in saved.single().spellings)
    }

    @Test
    fun `rebuild keeps edited words, drops stale automatic ones and fills new ones`() {
        catalog("Infinix", "Hot 30")
        val edited = row("nothing", listOf("\u043d\u0430\u0444\u0438\u043d\u0433"), edited = true)
        val stale = row("tecno", listOf("\u0442\u0435\u043a\u043d\u043e"))
        val changed = row("infinix", listOf("\u0441\u0442\u0430\u0440\u043e\u0435"))
        every { words.findAll() } returns listOf(edited, stale, changed)
        val saved = slot<SearchWord>()
        every { words.save(capture(saved)) } answers { firstArg() }

        service.rebuild()

        assertEquals(listOf("\u043d\u0430\u0444\u0438\u043d\u0433"), edited.spellings)
        verify { words.delete(stale) }
        verify(exactly = 0) { words.delete(edited) }
        assertEquals(rules.automatic("infinix"), changed.spellings)
        assertEquals("hot", saved.captured.word)
    }

    @Test
    fun `an edit marks the word, normalizes spellings and refuses repeats`() {
        catalog("Nothing", "Phone 2")
        val word = row("nothing", listOf("\u043d\u043e\u0442\u0438\u043d\u0433"))
        every { words.findById(word.id!!) } returns Optional.of(word)

        val typed = listOf("\u041d\u0430\u0444\u0438\u043d\u0433", "\u043d\u043e\u0443\u0444\u0438\u043d\u0433")
        val view = service.update(word.id!!, SearchWordInput(typed, 0))
        assertTrue(view.edited)
        assertEquals(typed.map { it.lowercase() }, view.spellings)
        assertEquals(1, view.models)

        val twice = SearchWordInput(listOf("\u0451\u0436", "\u0415\u0436"), 0)
        val error = assertThrows<ApiException> { service.update(word.id!!, twice) }
        assertEquals(Metadata.Errors.SEARCH_WORD_DUPLICATE, error.code)
    }

    @Test
    fun `an old version is refused, a reset brings the automatic spellings back`() {
        catalog("Nothing", "Phone 2")
        val word = row("nothing", listOf("\u043d\u0430\u0444\u0438\u043d\u0433"), edited = true).apply { version = 3 }
        every { words.findById(word.id!!) } returns Optional.of(word)

        val error = assertThrows<ApiException> { service.reset(word.id!!, 2) }
        assertEquals(HttpStatus.CONFLICT, error.status)

        val view = service.reset(word.id!!, 3)
        assertFalse(view.edited)
        assertEquals(rules.automatic("nothing"), view.spellings)
    }
}
