package ru.lcdmaster.catalog.dto

import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Size
import ru.lcdmaster.catalog.Metadata
import ru.lcdmaster.common.Metadata as CommonMetadata
import java.util.UUID

/** A word of the "Search" tab: [models] counts the models whose brand, name or aliases have it. */
data class SearchWordView(
    val id: UUID,
    val word: String,
    val spellings: List<String>,
    val edited: Boolean,
    val models: Int,
    val version: Long,
)

data class SearchWordInput(
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(min = 1, message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = Metadata.Search.SPELLINGS_MAX, message = CommonMetadata.Validation.TOO_MANY)
    val spellings: List<
        @Size(max = Metadata.Search.SPELLING_MAX, message = CommonMetadata.Validation.TOO_LONG)
        @Pattern(regexp = Metadata.Search.SPELLING_PATTERN, message = Metadata.Errors.SEARCH_WORD_LETTERS)
        String,
        >?,
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val version: Long?,
)

data class SearchWordReset(
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val version: Long?,
)
