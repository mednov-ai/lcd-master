package ru.lcdmaster.catalog.dto

import jakarta.validation.Valid
import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import ru.lcdmaster.catalog.Metadata
import ru.lcdmaster.common.Metadata as CommonMetadata

// Validation messages are message codes resolved by ApiExceptionHandler.

// --- Public responses ---

data class CatalogView(
    val brands: List<PublicBrand>,
    val models: List<PublicModel>,
    /** Slugs of the "most repaired" models in configured order. */
    val favorites: List<String>,
)

data class PublicBrand(val id: Long, val name: String)

data class PublicModel(val slug: String, val name: String, val brandId: Long, val aliases: List<String>)

data class ModelPricesView(
    val slug: String,
    val name: String,
    val brand: String,
    /** True when at least one shown price is a demo price. */
    val demo: Boolean,
    val services: List<PublicPrice>,
)

data class PublicPrice(
    val serviceId: Long,
    val name: String,
    /** null means "price on request". */
    val priceRub: Int?,
    val duration: String?,
    val demo: Boolean,
)

// --- Admin ---

data class BrandView(val id: Long, val name: String, val sort: Int, val visible: Boolean, val version: Long)

data class BrandInput(
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = 80, message = CommonMetadata.Validation.TOO_LONG)
    val name: String,
    val sort: Int = 0,
    val visible: Boolean = true,
    val version: Long? = null,
)

data class ModelView(
    val id: Long,
    val brandId: Long,
    val brandName: String,
    val name: String,
    val slug: String,
    val sort: Int,
    val visible: Boolean,
    val aliases: List<String>,
    val version: Long,
)

data class ModelInput(
    val brandId: Long,
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = 120, message = CommonMetadata.Validation.TOO_LONG)
    val name: String,
    val sort: Int = 0,
    val visible: Boolean = true,
    @field:Size(max = 20, message = CommonMetadata.Validation.TOO_MANY)
    val aliases: List<@Size(max = 120, message = CommonMetadata.Validation.TOO_LONG) String> = emptyList(),
    val version: Long? = null,
)

data class ServiceView(val id: Long, val name: String, val sort: Int, val visible: Boolean, val version: Long)

data class ServiceInput(
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = 120, message = CommonMetadata.Validation.TOO_LONG)
    val name: String,
    val sort: Int = 0,
    val visible: Boolean = true,
    val version: Long? = null,
)

data class TariffSheet(
    val modelId: Long,
    val modelName: String,
    val brandName: String,
    val slug: String,
    val rows: List<TariffRow>,
)

data class TariffRow(
    val serviceId: Long,
    val serviceName: String,
    val serviceVisible: Boolean,
    val priceRub: Int?,
    val durationText: String?,
    val demo: Boolean,
    /** null when the model has no price row for this service yet. */
    val version: Long?,
)

data class TariffUpdate(@field:Valid val rows: List<TariffRowInput>)

data class TariffRowInput(
    val serviceId: Long,
    @field:Min(value = 0, message = Metadata.Validation.PRICE_MIN)
    @field:Max(value = 1_000_000, message = Metadata.Validation.PRICE_MAX)
    val priceRub: Int?,
    @field:Size(max = 60, message = CommonMetadata.Validation.TOO_LONG) val durationText: String?,
    /** null lets the server decide: the demo flag is cleared when the price changes. */
    val demo: Boolean? = null,
    val version: Long?,
)

data class FavoriteView(val modelId: Long, val slug: String, val name: String, val brandName: String)

data class FavoritesInput(val modelIds: List<Long>)

data class CatalogStats(val demoPrices: Long)
