package ru.lcdmaster.requests.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.time.Instant
import ru.lcdmaster.requests.Metadata
import ru.lcdmaster.requests.entity.TemplateKind
import ru.lcdmaster.common.Metadata as CommonMetadata

data class TemplateView(
    val kind: TemplateKind,
    val body: String,
    val version: Long,
    val updatedAt: Instant?,
    val updatedByName: String?,
)

data class TemplateForm(
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = Metadata.Templates.BODY_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val body: String,
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val version: Long?,
)
