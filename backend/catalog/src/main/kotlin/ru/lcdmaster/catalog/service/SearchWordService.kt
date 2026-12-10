package ru.lcdmaster.catalog.service

import org.springframework.boot.context.event.ApplicationReadyEvent
import org.springframework.context.event.EventListener
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.catalog.Metadata
import ru.lcdmaster.catalog.dto.SearchWordInput
import ru.lcdmaster.catalog.dto.SearchWordView
import ru.lcdmaster.catalog.entity.Brand
import ru.lcdmaster.catalog.entity.DeviceModel
import ru.lcdmaster.catalog.entity.SearchWord
import ru.lcdmaster.catalog.repo.BrandRepository
import ru.lcdmaster.catalog.repo.DeviceModelRepository
import ru.lcdmaster.catalog.repo.SearchWordRepository
import ru.lcdmaster.common.error.fieldError
import ru.lcdmaster.common.error.notFound
import ru.lcdmaster.common.error.stale
import java.util.UUID

/** Names of a model the search reads: its brand, its own name and its aliases. */
fun searchNames(model: DeviceModel): List<String> {
    val names = mutableListOf(model.brand.name, model.name)
    for (alias in model.aliases) names.add(alias.alias)
    return names
}

/**
 * Russian spellings of the Latin words of catalog names (specs/catalog-admin, "Search spellings").
 * New words get automatic spellings when a brand or model is saved; at start the automatic ones are rebuilt.
 * Spellings the administrator edited are never rewritten.
 */
@Service
@Transactional
class SearchWordService(
    private val words: SearchWordRepository,
    private val brands: BrandRepository,
    private val models: DeviceModelRepository,
    private val rules: SpellingRules,
) {
    /** Adds the words of [names] the table does not have yet; existing words stay as they are. */
    fun refresh(names: Collection<String>) {
        val wanted = linkedSetOf<String>()
        for (name in names) wanted.addAll(rules.words(name))
        if (wanted.isEmpty()) return
        val known = mutableSetOf<String>()
        for (row in words.findAllByWordIn(wanted)) known.add(row.word)
        for (word in wanted) {
            if (word !in known) words.save(SearchWord(word, rules.automatic(word)))
        }
    }

    /** At start: adds missing words, recomputes automatic spellings, drops automatic words no name has. */
    @EventListener(ApplicationReadyEvent::class)
    fun rebuild() {
        val counts = wordCounts()
        val present = mutableSetOf<String>()
        for (row in words.findAll()) {
            present.add(row.word)
            if (row.edited) continue
            if (row.word in counts) {
                val automatic = rules.automatic(row.word)
                if (automatic != row.spellings) row.spellings = automatic
            } else {
                words.delete(row)
            }
        }
        for (word in counts.keys) {
            if (word !in present) words.save(SearchWord(word, rules.automatic(word)))
        }
    }

    @Transactional(readOnly = true)
    fun list(): List<SearchWordView> {
        val counts = wordCounts()
        val result = mutableListOf<SearchWordView>()
        for (row in words.findAllByOrderByWordAsc()) {
            val count = counts[row.word]
            if (count != null || row.edited) result.add(row.view(count ?: 0))
        }
        return result
    }

    fun update(id: UUID, input: SearchWordInput): SearchWordView {
        val row = words.findById(id).orElse(null) ?: notFound(Metadata.Errors.SEARCH_WORD_NOT_FOUND)
        if (input.version!! != row.version) stale()
        val spellings = mutableListOf<String>()
        for ((index, value) in input.spellings!!.withIndex()) {
            val spelling = normalizeSpelling(value)
            if (spelling in spellings) fieldError("spellings[$index]", Metadata.Errors.SEARCH_WORD_DUPLICATE, value)
            spellings.add(spelling)
        }
        row.spellings = spellings
        row.edited = true
        return words.saveAndFlush(row).view(wordCounts()[row.word] ?: 0)
    }

    /** Back to the automatic spellings: the word is no longer marked as edited. */
    fun reset(id: UUID, version: Long): SearchWordView {
        val row = words.findById(id).orElse(null) ?: notFound(Metadata.Errors.SEARCH_WORD_NOT_FOUND)
        if (version != row.version) stale()
        row.spellings = rules.automatic(row.word)
        row.edited = false
        return words.saveAndFlush(row).view(wordCounts()[row.word] ?: 0)
    }

    /** Spellings of the words of the visible names, for the public catalog. */
    @Transactional(readOnly = true)
    fun spellingsOf(visibleBrands: List<Brand>, visibleModels: List<DeviceModel>): Map<String, List<String>> {
        val wanted = mutableSetOf<String>()
        for (brand in visibleBrands) wanted.addAll(rules.words(brand.name))
        for (model in visibleModels) {
            for (name in searchNames(model)) wanted.addAll(rules.words(name))
        }
        if (wanted.isEmpty()) return emptyMap()
        val result = sortedMapOf<String, List<String>>()
        for (row in words.findAllByWordIn(wanted)) result[row.word] = row.spellings
        return result
    }

    /** Word -> number of models whose names have it; a word of a brand without models counts zero. */
    private fun wordCounts(): Map<String, Int> {
        val counts = HashMap<String, Int>()
        for (brand in brands.findAll()) {
            for (word in rules.words(brand.name)) counts.putIfAbsent(word, 0)
        }
        for (model in models.findAllWithAliasesBy()) {
            val modelWords = mutableSetOf<String>()
            for (name in searchNames(model)) modelWords.addAll(rules.words(name))
            for (word in modelWords) counts[word] = (counts[word] ?: 0) + 1
        }
        return counts
    }

    private fun SearchWord.view(models: Int) = SearchWordView(id!!, word, spellings, edited, models, version)
}
