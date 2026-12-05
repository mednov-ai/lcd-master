package ru.lcdmaster.catalog.dto

import jakarta.validation.Valid
import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import ru.lcdmaster.catalog.Metadata
import ru.lcdmaster.common.Metadata as CommonMetadata
import java.util.UUID

// Validation messages are message codes resolved by ApiExceptionHandler.
// Required non-text fields are nullable with @NotNull: a missing value gets a field error, not a parse error.

// --- Public responses ---

data class CatalogView(
    val brands: List<PublicBrand>,
    val models: List<PublicModel>,
    /** Slugs of the "most repaired" models in configured order. */
    val favorites: List<String>,
)

data class PublicBrand(val id: UUID, val name: String)

/** [id] lets the admin put a catalog model into an order; the site uses the slug. */
data class PublicModel(val id: UUID, val slug: String, val name: String, val brandId: UUID, val aliases: List<String>)

data class ModelPricesView(
    val slug: String,
    val name: String,
    val brand: String,
    /** True when at least one shown price is a demo price. */
    val demo: Boolean,
    val services: List<PublicPrice>,
)

data class PublicPrice(
    val serviceId: UUID,
    val name: String,
    /** null means "price on request". */
    val priceRub: Int?,
    val duration: String?,
    val demo: Boolean,
)

// --- Admin ---

data class BrandView(val id: UUID, val name: String, val sort: Int, val visible: Boolean, val version: Long)

data class BrandInput(
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = Metadata.Limits.BRAND_NAME_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val name: String,
    val sort: Int = 0,
    val visible: Boolean = true,
    val version: Long? = null,
)

data class ModelView(
    val id: UUID,
    val brandId: UUID,
    val brandName: String,
    val name: String,
    val slug: String,
    val sort: Int,
    val visible: Boolean,
    val aliases: List<String>,
    val version: Long,
)

data class ModelInput(
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val brandId: UUID?,
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = Metadata.Limits.MODEL_NAME_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val name: String,
    val sort: Int = 0,
    val visible: Boolean = true,
    @field:Size(max = Metadata.Limits.ALIASES_MAX, message = CommonMetadata.Validation.TOO_MANY)
    val aliases: List<@Size(max = Metadata.Limits.ALIAS_MAX, message = CommonMetadata.Validation.TOO_LONG) String> =
        emptyList(),
    val version: Long? = null,
)

data class ServiceView(val id: UUID, val name: String, val sort: Int, val visible: Boolean, val version: Long)

data class ServiceInput(
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = Metadata.Limits.SERVICE_NAME_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val name: String,
    val sort: Int = 0,
    val visible: Boolean = true,
    val version: Long? = null,
)

data class TariffSheet(
    val modelId: UUID,
    val modelName: String,
    val brandName: String,
    val slug: String,
    val rows: List<TariffRow>,
)

data class TariffRow(
    val serviceId: UUID,
    val serviceName: String,
    val serviceVisible: Boolean,
    val priceRub: Int?,
    val durationText: String?,
    val demo: Boolean,
    /** null when the model has no price row for this service yet. */
    val version: Long?,
)

data class TariffUpdate(
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    @field:Valid
    val rows: List<TariffRowInput>?,
)

data class TariffRowInput(
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val serviceId: UUID?,
    @field:Min(value = Metadata.Limits.PRICE_MIN, message = CommonMetadata.Validation.PRICE_MIN)
    @field:Max(value = Metadata.Limits.PRICE_MAX, message = CommonMetadata.Validation.PRICE_MAX)
    val priceRub: Int?,
    @field:Size(max = Metadata.Limits.DURATION_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val durationText: String?,
    /** null lets the server decide: the demo flag is cleared when the price changes. */
    val demo: Boolean? = null,
    val version: Long?,
)

data class FavoriteView(val modelId: UUID, val slug: String, val name: String, val brandName: String)

data class FavoritesInput(@field:NotNull(message = CommonMetadata.Validation.REQUIRED) val modelIds: List<UUID>?)

data class CatalogStats(val demoPrices: Long)
