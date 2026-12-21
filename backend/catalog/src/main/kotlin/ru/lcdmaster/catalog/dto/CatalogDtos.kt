package ru.lcdmaster.catalog.dto

import jakarta.validation.Valid
import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import ru.lcdmaster.catalog.Metadata
import ru.lcdmaster.common.entity.DeviceType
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
    /** Russian spellings of the Latin words of the visible names, for the search, by the Latin word. */
    val spellings: Map<String, List<String>>,
)

data class PublicBrand(val id: UUID, val name: String)

/** [id] lets the admin put a catalog model into an order; the site uses the slug. */
data class PublicModel(val id: UUID, val slug: String, val name: String, val brandId: UUID, val aliases: List<String>)

data class ModelPricesView(
    val slug: String,
    val name: String,
    val brand: String,
    /** The site picks the repair photo by it. */
    val deviceType: DeviceType,
    val services: List<PublicPrice>,
)

data class PublicPrice(
    val serviceId: UUID,
    val name: String,
    /** null means "price on request". */
    val priceRub: Int?,
    /** The price is the least one, shown as "from". */
    val fromPrice: Boolean,
    /** Repair time in minutes; null when not set. */
    val durationMinutes: Int?,
    /** Caption of the "What happened?" button that ticks this service; null means no button. */
    val symptom: String?,
    /** "One of" group: services of the model with the same group exclude each other; null means none. */
    val choiceGroup: String?,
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

data class ServiceView(
    val id: UUID,
    val name: String,
    val sort: Int,
    val visible: Boolean,
    val symptom: String?,
    val choiceGroup: String?,
    val version: Long,
)

data class ServiceInput(
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = Metadata.Limits.SERVICE_NAME_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val name: String,
    val sort: Int = 0,
    val visible: Boolean = true,
    /** Blank means no button. */
    @field:Size(max = Metadata.Limits.SERVICE_SYMPTOM_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val symptom: String? = null,
    /** Blank means the service excludes nothing. */
    @field:Size(max = Metadata.Limits.SERVICE_CHOICE_GROUP_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val choiceGroup: String? = null,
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
    val fromPrice: Boolean,
    val durationMinutes: Int?,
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
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val fromPrice: Boolean?,
    @field:Min(value = Metadata.Limits.DURATION_MIN_MINUTES, message = Metadata.Errors.DURATION_RANGE)
    @field:Max(value = Metadata.Limits.DURATION_MAX_MINUTES, message = Metadata.Errors.DURATION_RANGE)
    val durationMinutes: Int?,
    val version: Long?,
)

data class FavoriteView(val modelId: UUID, val slug: String, val name: String, val brandName: String)

data class FavoritesInput(@field:NotNull(message = CommonMetadata.Validation.REQUIRED) val modelIds: List<UUID>?)

/** Prices of a whole brand: one table per device type, models in rows, visible services in columns. */
data class BrandPriceGrid(val brandId: UUID, val brandName: String, val groups: List<PriceGridGroup>)

data class PriceGridGroup(val deviceType: DeviceType, val services: List<GridService>, val models: List<GridModel>)

data class GridService(val id: UUID, val name: String)

/** [cells] follow the order of the group's services. */
data class GridModel(val id: UUID, val name: String, val visible: Boolean, val cells: List<GridCell>)

/** [version] is null when the model has no price row for this service yet. */
data class GridCell(val serviceId: UUID, val priceRub: Int?, val fromPrice: Boolean, val version: Long?)

data class GridUpdate(
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    @field:Valid
    val cells: List<GridCellInput>?,
)

/** A changed cell only; the repair time of the cell stays as stored. */
data class GridCellInput(
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val modelId: UUID?,
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val serviceId: UUID?,
    @field:Min(value = Metadata.Limits.PRICE_MIN, message = CommonMetadata.Validation.PRICE_MIN)
    @field:Max(value = Metadata.Limits.PRICE_MAX, message = CommonMetadata.Validation.PRICE_MAX)
    val priceRub: Int?,
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val fromPrice: Boolean?,
    val version: Long?,
)

// --- Price sheet (.xlsx) ---

enum class SheetField { PRICE, DURATION }

/** One cell the file changes: [before] and [after] are the price in rubles, or the time in minutes. */
data class SheetChange(
    val brand: String,
    val model: String,
    val service: String,
    val field: SheetField,
    val before: String?,
    val after: String?,
    /** For a price: the "from" mark before and after. */
    val beforeFrom: Boolean = false,
    val afterFrom: Boolean = false,
)

/** A model the file names that is not in the catalog yet; [similar] is an existing model it may be a typo of. */
data class SheetNewModel(
    val brand: String,
    val name: String,
    val deviceType: DeviceType,
    val newBrand: Boolean,
    val similar: String?,
)

/**
 * A problem in the file: [sheet] is null for the whole file, [row] counts from 1 as in Excel,
 * [column] is the column title.
 */
data class SheetError(val sheet: String?, val row: Int?, val column: String?, val message: String)

data class SheetFavorites(val before: List<String>, val after: List<String>)

/**
 * What applying the file would change; nothing is changed yet. [revision] names the catalog state the report
 * was made for: applying fails if the catalog changed meanwhile. [cleared] are prices the file leaves empty.
 */
data class SheetReport(
    val revision: String,
    val changes: List<SheetChange>,
    val cleared: List<SheetChange>,
    val newModels: List<SheetNewModel>,
    val favorites: SheetFavorites?,
    val errors: List<SheetError>,
)

data class SheetApplied(val cells: Int, val models: Int, val favorites: Boolean)
