package ru.lcdmaster.catalog.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.contract.ServiceUsage
import ru.lcdmaster.catalog.entity.Brand
import ru.lcdmaster.catalog.entity.DeviceModel
import ru.lcdmaster.catalog.entity.FavoriteModel
import ru.lcdmaster.catalog.entity.ModelPrice
import ru.lcdmaster.catalog.entity.RepairService
import ru.lcdmaster.catalog.repo.BrandRepository
import ru.lcdmaster.catalog.repo.DeviceModelRepository
import ru.lcdmaster.catalog.repo.FavoriteModelRepository
import ru.lcdmaster.catalog.repo.ModelPriceRepository
import ru.lcdmaster.catalog.repo.RepairServiceRepository
import ru.lcdmaster.catalog.dto.BrandInput
import ru.lcdmaster.catalog.dto.BrandView
import ru.lcdmaster.catalog.dto.CatalogStats
import ru.lcdmaster.catalog.dto.FavoriteView
import ru.lcdmaster.catalog.dto.ModelInput
import ru.lcdmaster.catalog.dto.ModelView
import ru.lcdmaster.catalog.dto.ServiceInput
import ru.lcdmaster.catalog.dto.ServiceView
import ru.lcdmaster.catalog.dto.TariffRow
import ru.lcdmaster.catalog.dto.TariffSheet
import ru.lcdmaster.catalog.dto.TariffUpdate
import ru.lcdmaster.common.entity.DeviceType
import ru.lcdmaster.common.error.badRequest
import ru.lcdmaster.common.error.conflict
import ru.lcdmaster.common.error.stale
import ru.lcdmaster.common.error.fieldError
import ru.lcdmaster.common.error.notFound
import ru.lcdmaster.common.util.slugify
import ru.lcdmaster.catalog.Metadata

const val MAX_FAVORITES = 12

private fun checkVersion(expected: Long?, actual: Long) {
    if (expected != null && expected != actual) stale()
}

@Service
@Transactional
class CatalogAdminService(
    private val brands: BrandRepository,
    private val models: DeviceModelRepository,
    private val services: RepairServiceRepository,
    private val prices: ModelPriceRepository,
    private val favorites: FavoriteModelRepository,
    private val usages: List<ServiceUsage>,
) {
    // --- Brands ---

    @Transactional(readOnly = true)
    fun brands(): List<BrandView> = brands.findAllByOrderBySortAscNameAsc().map { it.view() }

    fun createBrand(input: BrandInput): BrandView {
        val name = input.name.trim()
        if (brands.findByNameIgnoreCase(name) != null) fieldError("name", Metadata.Errors.BRAND_DUPLICATE, name)
        return brands.save(Brand(name, input.sort, input.visible)).view()
    }

    fun updateBrand(id: Long, input: BrandInput): BrandView {
        val brand = brands.findById(id).orElse(null) ?: notFound(Metadata.Errors.BRAND_NOT_FOUND)
        checkVersion(input.version, brand.version)
        val name = input.name.trim()
        val sameName = brands.findByNameIgnoreCase(name)
        if (sameName != null && sameName.id != id) {
            fieldError("name", Metadata.Errors.BRAND_DUPLICATE, name)
        }
        val renamed = brand.name != name
        brand.name = name
        brand.sort = input.sort
        brand.visible = input.visible
        if (renamed) models.findAllByBrandIdOrderBySortAscNameAsc(id).forEach { it.slug = uniqueSlug(it, brand.name, it.name) }
        return brands.saveAndFlush(brand).view()
    }

    fun deleteBrand(id: Long) {
        val brand = brands.findById(id).orElse(null) ?: notFound(Metadata.Errors.BRAND_NOT_FOUND)
        if (models.existsByBrandId(id))
            conflict(Metadata.Errors.BRAND_IN_USE)
        brands.delete(brand)
    }

    // --- Models ---

    @Transactional(readOnly = true)
    fun models(brandId: Long): List<ModelView> = models.findAllByBrandIdOrderBySortAscNameAsc(brandId).map { it.view() }

    @Transactional(readOnly = true)
    fun model(id: Long): ModelView = (models.findWithAliasesById(id) ?: notFound(Metadata.Errors.MODEL_NOT_FOUND)).view()

    fun createModel(input: ModelInput): ModelView {
        val brand = brands.findById(input.brandId).orElse(null)
            ?: fieldError("brandId", Metadata.Errors.BRAND_NOT_FOUND)
        val name = input.name.trim()
        if (models.findByBrandIdAndNameIgnoreCase(brand.id!!, name) != null)
            fieldError("name", Metadata.Errors.MODEL_DUPLICATE, name, brand.name)
        val model = DeviceModel(brand, DeviceType.PHONE, name, "", input.sort, input.visible)
        model.slug = uniqueSlug(model, brand.name, name)
        model.replaceAliases(input.aliases)
        return models.save(model).view()
    }

    fun updateModel(id: Long, input: ModelInput): ModelView {
        val model = models.findWithAliasesById(id) ?: notFound(Metadata.Errors.MODEL_NOT_FOUND)
        checkVersion(input.version, model.version)
        val brand = brands.findById(input.brandId).orElse(null)
            ?: fieldError("brandId", Metadata.Errors.BRAND_NOT_FOUND)
        val name = input.name.trim()
        models.findByBrandIdAndNameIgnoreCase(brand.id!!, name)?.let {
            if (it.id != id) fieldError("name", Metadata.Errors.MODEL_DUPLICATE, name, brand.name)
        }
        val renamed = model.name != name || model.brand.id != brand.id
        model.brand = brand
        model.name = name
        model.sort = input.sort
        model.visible = input.visible
        model.replaceAliases(input.aliases)
        if (renamed) model.slug = uniqueSlug(model, brand.name, name)
        return models.saveAndFlush(model).view()
    }

    private fun uniqueSlug(model: DeviceModel, brandName: String, name: String): String {
        val base = slugify("$brandName $name").ifEmpty { "model" }
        var slug = base
        var n = 2
        while (slug != model.slug && models.existsBySlug(slug)) slug = "$base-${n++}"
        return slug
    }

    // --- Services ---

    @Transactional(readOnly = true)
    fun services(): List<ServiceView> = services.findAllByDeviceTypeOrderBySortAscNameAsc(DeviceType.PHONE).map { it.view() }

    fun createService(input: ServiceInput): ServiceView {
        val name = input.name.trim()
        if (services.findByDeviceTypeAndNameIgnoreCase(DeviceType.PHONE, name) != null)
            fieldError("name", Metadata.Errors.SERVICE_DUPLICATE, name)
        return services.save(RepairService(DeviceType.PHONE, name, input.sort, input.visible)).view()
    }

    fun updateService(id: Long, input: ServiceInput): ServiceView {
        val service = services.findById(id).orElse(null) ?: notFound(Metadata.Errors.SERVICE_NOT_FOUND)
        checkVersion(input.version, service.version)
        val name = input.name.trim()
        services.findByDeviceTypeAndNameIgnoreCase(service.deviceType, name)?.let {
            if (it.id != id) fieldError("name", Metadata.Errors.SERVICE_DUPLICATE, name)
        }
        service.name = name
        service.sort = input.sort
        service.visible = input.visible
        return services.saveAndFlush(service).view()
    }

    fun deleteService(id: Long) {
        val service = services.findById(id).orElse(null) ?: notFound(Metadata.Errors.SERVICE_NOT_FOUND)
        if (prices.existsByServiceId(id) || usages.any { it.isServiceUsed(id) })
            conflict(Metadata.Errors.SERVICE_IN_USE)
        services.delete(service)
    }

    // --- Model tariffs ---

    @Transactional(readOnly = true)
    fun tariffs(modelId: Long): TariffSheet {
        val model = models.findWithAliasesById(modelId) ?: notFound(Metadata.Errors.MODEL_NOT_FOUND)
        val byService = prices.findAllByModelId(modelId).associateBy { it.service.id }
        val rows = services.findAllByDeviceTypeOrderBySortAscNameAsc(model.deviceType).map { s ->
            val p = byService[s.id]
            TariffRow(s.id!!, s.name, s.visible, p?.priceRub, p?.durationText, p?.demo ?: false, p?.version)
        }
        return TariffSheet(model.id!!, model.name, model.brand.name, model.slug, rows)
    }

    fun saveTariffs(modelId: Long, update: TariffUpdate): TariffSheet {
        val model = models.findWithAliasesById(modelId) ?: notFound(Metadata.Errors.MODEL_NOT_FOUND)
        val existing = prices.findAllByModelId(modelId).associateBy { it.service.id!! }
        val allowed = services.findAllByDeviceTypeOrderBySortAscNameAsc(model.deviceType).associateBy { it.id!! }
        if (update.rows.map { it.serviceId }.toSet().size != update.rows.size)
            badRequest(Metadata.Errors.TARIFF_DUPLICATE_SERVICE)
        update.rows.forEach { row ->
            val service = allowed[row.serviceId] ?: badRequest(Metadata.Errors.SERVICE_NOT_FOUND)
            val duration = row.durationText?.trim()?.ifEmpty { null }
            val current = existing[row.serviceId]
            if (current == null) {
                if (row.version != null) stale()
                if (row.priceRub == null && duration == null && row.demo != true) return@forEach
                prices.save(ModelPrice(model, service, row.priceRub, duration, row.demo ?: false))
            } else {
                if (row.version != current.version) stale()
                val priceChanged = current.priceRub != row.priceRub
                if (!priceChanged && current.durationText == duration && (row.demo == null || row.demo == current.demo))
                    return@forEach
                current.demo = row.demo ?: (current.demo && !priceChanged)
                current.priceRub = row.priceRub
                current.durationText = duration
            }
        }
        prices.flush()
        return tariffs(modelId)
    }

    // --- Most repaired (favorites) ---

    @Transactional(readOnly = true)
    fun favorites(): List<FavoriteView> = favorites.findAllByOrderByPositionAsc().map {
        FavoriteView(it.model.id!!, it.model.slug, it.model.name, it.model.brand.name)
    }

    fun saveFavorites(modelIds: List<Long>): List<FavoriteView> {
        if (modelIds.size > MAX_FAVORITES)
            fieldError("modelIds", Metadata.Errors.FAVORITES_LIMIT, MAX_FAVORITES)
        if (modelIds.toSet().size != modelIds.size) fieldError("modelIds", Metadata.Errors.FAVORITES_DUPLICATE)
        val found = models.findAllByIdIn(modelIds).associateBy { it.id!! }
        if (found.size != modelIds.size) fieldError("modelIds", Metadata.Errors.FAVORITES_MODEL_NOT_FOUND)
        val current = favorites.findAllByOrderByPositionAsc().associateBy { it.model.id!! }
        current.values.filter { it.model.id !in found }.forEach { favorites.delete(it) }
        favorites.flush()
        modelIds.forEachIndexed { index, id ->
            val fav = current[id]
            if (fav == null) favorites.save(FavoriteModel(found.getValue(id), index)) else fav.position = index
        }
        favorites.flush()
        return favorites()
    }

    @Transactional(readOnly = true)
    fun stats() = CatalogStats(prices.countShownDemoPrices())

    private fun Brand.view() = BrandView(id!!, name, sort, visible, version)

    private fun DeviceModel.view() =
        ModelView(id!!, brand.id!!, brand.name, name, slug, sort, visible, aliases.map { it.alias }.sorted(), version)

    private fun RepairService.view() = ServiceView(id!!, name, sort, visible, version)
}
