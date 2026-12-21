package ru.lcdmaster.catalog.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.contract.ServiceUsage
import ru.lcdmaster.catalog.entity.Brand
import ru.lcdmaster.catalog.entity.DeviceModel
import ru.lcdmaster.catalog.entity.FavoriteModel
import ru.lcdmaster.catalog.entity.RepairService
import ru.lcdmaster.catalog.repo.BrandRepository
import ru.lcdmaster.catalog.repo.DeviceModelRepository
import ru.lcdmaster.catalog.repo.FavoriteModelRepository
import ru.lcdmaster.catalog.repo.ModelPriceRepository
import ru.lcdmaster.catalog.repo.RepairServiceRepository
import ru.lcdmaster.catalog.dto.BrandInput
import ru.lcdmaster.catalog.dto.BrandView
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
import ru.lcdmaster.catalog.Metadata
import java.util.UUID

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
    private val writer: PriceWriter,
    private val usages: List<ServiceUsage>,
    private val searchWords: SearchWordService,
) {
    // --- Brands ---

    @Transactional(readOnly = true)
    fun brands(): List<BrandView> = brands.findAllByOrderBySortAscNameAsc().map { it.view() }

    fun createBrand(input: BrandInput): BrandView {
        val name = input.name.trim()
        if (brands.findByNameIgnoreCase(name) != null) fieldError("name", Metadata.Errors.BRAND_DUPLICATE, name)
        searchWords.refresh(listOf(name))
        return brands.save(Brand(name, input.sort, input.visible)).view()
    }

    fun updateBrand(id: UUID, input: BrandInput): BrandView {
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
        if (renamed) {
            for (model in models.findAllByBrandIdOrderBySortAscNameAsc(id)) {
                model.slug = uniqueSlug(models, model, brand.name, model.name)
            }
            searchWords.refresh(listOf(name))
        }
        return brands.saveAndFlush(brand).view()
    }

    fun deleteBrand(id: UUID) {
        val brand = brands.findById(id).orElse(null) ?: notFound(Metadata.Errors.BRAND_NOT_FOUND)
        if (models.existsByBrandId(id))
            conflict(Metadata.Errors.BRAND_IN_USE)
        brands.delete(brand)
    }

    // --- Models ---

    @Transactional(readOnly = true)
    fun models(brandId: UUID): List<ModelView> = models.findAllByBrandIdOrderBySortAscNameAsc(brandId).map { it.view() }

    @Transactional(readOnly = true)
    fun model(id: UUID): ModelView = (models.findWithAliasesById(id) ?: notFound(Metadata.Errors.MODEL_NOT_FOUND)).view()

    fun createModel(input: ModelInput): ModelView {
        val brand = brands.findById(input.brandId!!).orElse(null)
            ?: fieldError("brandId", Metadata.Errors.BRAND_NOT_FOUND)
        val name = input.name.trim()
        if (models.findByBrandIdAndNameIgnoreCase(brand.id!!, name) != null)
            fieldError("name", Metadata.Errors.MODEL_DUPLICATE, name, brand.name)
        val model = DeviceModel(brand, DeviceType.PHONE, name, "", input.sort, input.visible)
        model.slug = uniqueSlug(models, model, brand.name, name)
        model.replaceAliases(input.aliases)
        searchWords.refresh(searchNames(model))
        return models.save(model).view()
    }

    fun updateModel(id: UUID, input: ModelInput): ModelView {
        val model = models.findWithAliasesById(id) ?: notFound(Metadata.Errors.MODEL_NOT_FOUND)
        checkVersion(input.version, model.version)
        val brand = brands.findById(input.brandId!!).orElse(null)
            ?: fieldError("brandId", Metadata.Errors.BRAND_NOT_FOUND)
        val name = input.name.trim()
        val sameName = models.findByBrandIdAndNameIgnoreCase(brand.id!!, name)
        if (sameName != null && sameName.id != id) {
            fieldError("name", Metadata.Errors.MODEL_DUPLICATE, name, brand.name)
        }
        val renamed = model.name != name || model.brand.id != brand.id
        model.brand = brand
        model.name = name
        model.sort = input.sort
        model.visible = input.visible
        model.replaceAliases(input.aliases)
        if (renamed) model.slug = uniqueSlug(models, model, brand.name, name)
        searchWords.refresh(searchNames(model))
        return models.saveAndFlush(model).view()
    }

    // --- Services ---

    @Transactional(readOnly = true)
    fun services(): List<ServiceView> = services.findAllByDeviceTypeOrderBySortAscNameAsc(DeviceType.PHONE).map { it.view() }

    fun createService(input: ServiceInput): ServiceView {
        val name = input.name.trim()
        if (services.findByDeviceTypeAndNameIgnoreCase(DeviceType.PHONE, name) != null)
            fieldError("name", Metadata.Errors.SERVICE_DUPLICATE, name)
        val symptom = checkedSymptom(DeviceType.PHONE, null, input.symptom)
        val group = knownChoiceGroup(DeviceType.PHONE, input.choiceGroup)
        val service = RepairService(DeviceType.PHONE, name, input.sort, input.visible, symptom, group)
        return services.save(service).view()
    }

    fun updateService(id: UUID, input: ServiceInput): ServiceView {
        val service = services.findById(id).orElse(null) ?: notFound(Metadata.Errors.SERVICE_NOT_FOUND)
        checkVersion(input.version, service.version)
        val name = input.name.trim()
        val sameName = services.findByDeviceTypeAndNameIgnoreCase(service.deviceType, name)
        if (sameName != null && sameName.id != id) {
            fieldError("name", Metadata.Errors.SERVICE_DUPLICATE, name)
        }
        service.symptom = checkedSymptom(service.deviceType, id, input.symptom)
        service.choiceGroup = knownChoiceGroup(service.deviceType, input.choiceGroup)
        service.name = name
        service.sort = input.sort
        service.visible = input.visible
        return services.saveAndFlush(service).view()
    }

    /**
     * A symptom is one button on the site, so two services of one device type cannot share it (case ignored).
     * Blank means no button and is stored as null.
     */
    private fun checkedSymptom(type: DeviceType, ownId: UUID?, raw: String?): String? {
        val symptom = raw?.trim()
        if (symptom.isNullOrEmpty()) return null
        for (other in services.findAllByDeviceTypeOrderBySortAscNameAsc(type)) {
            if (other.id != ownId && other.symptom.equals(symptom, ignoreCase = true))
                fieldError("symptom", Metadata.Errors.SERVICE_SYMPTOM_DUPLICATE, symptom)
        }
        return symptom
    }

    /**
     * Services of one device type with the same "one of" group exclude each other on the site. The group is
     * compared with the case ignored, so a new spelling of an existing group takes the existing one.
     * Blank means no group and is stored as null.
     */
    private fun knownChoiceGroup(type: DeviceType, raw: String?): String? {
        val group = raw?.trim()
        if (group.isNullOrEmpty()) return null
        for (other in services.findAllByDeviceTypeOrderBySortAscNameAsc(type)) {
            val known = other.choiceGroup
            if (known != null && known.equals(group, ignoreCase = true)) return known
        }
        return group
    }

    fun deleteService(id: UUID) {
        val service = services.findById(id).orElse(null) ?: notFound(Metadata.Errors.SERVICE_NOT_FOUND)
        if (prices.existsByServiceId(id) || usages.any { it.isServiceUsed(id) })
            conflict(Metadata.Errors.SERVICE_IN_USE)
        services.delete(service)
    }

    // --- Model tariffs ---

    @Transactional(readOnly = true)
    fun tariffs(modelId: UUID): TariffSheet {
        val model = models.findWithAliasesById(modelId) ?: notFound(Metadata.Errors.MODEL_NOT_FOUND)
        val byService = prices.findAllByModelId(modelId).associateBy { it.service.id }
        val rows = services.findAllByDeviceTypeOrderBySortAscNameAsc(model.deviceType).map { s ->
            val p = byService[s.id]
            TariffRow(s.id!!, s.name, s.visible, p?.priceRub, p?.fromPrice ?: false, p?.durationMinutes, p?.version)
        }
        return TariffSheet(model.id!!, model.name, model.brand.name, model.slug, rows)
    }

    fun saveTariffs(modelId: UUID, update: TariffUpdate): TariffSheet {
        val model = models.findWithAliasesById(modelId) ?: notFound(Metadata.Errors.MODEL_NOT_FOUND)
        val existing = prices.findAllByModelId(modelId).associateBy { it.service.id!! }
        val allowed = services.findAllByDeviceTypeOrderBySortAscNameAsc(model.deviceType).associateBy { it.id!! }
        val rows = update.rows!!
        if (rows.map { it.serviceId }.toSet().size != rows.size)
            badRequest(Metadata.Errors.TARIFF_DUPLICATE_SERVICE)
        for ((index, row) in rows.withIndex()) {
            val serviceId = row.serviceId!!
            val service = allowed[serviceId] ?: badRequest(Metadata.Errors.SERVICE_NOT_FOUND)
            if (row.fromPrice!! && row.priceRub == null) {
                fieldError("rows[$index].priceRub", Metadata.Errors.FROM_WITHOUT_PRICE)
            }
            val cell = PriceCell(row.priceRub, row.fromPrice, row.durationMinutes, row.version)
            writer.write(model, service, existing[serviceId], cell)
        }
        writer.flush()
        return tariffs(modelId)
    }

    // --- Most repaired (favorites) ---

    @Transactional(readOnly = true)
    fun favorites(): List<FavoriteView> = favorites.findAllByOrderByPositionAsc().map {
        FavoriteView(it.model.id!!, it.model.slug, it.model.name, it.model.brand.name)
    }

    fun saveFavorites(modelIds: List<UUID>): List<FavoriteView> {
        if (modelIds.size > Metadata.Favorites.MAX) {
            fieldError("modelIds", Metadata.Errors.FAVORITES_LIMIT, Metadata.Favorites.MAX)
        }
        if (modelIds.toSet().size != modelIds.size) fieldError("modelIds", Metadata.Errors.FAVORITES_DUPLICATE)
        val found = models.findAllByIdIn(modelIds).associateBy { it.id!! }
        if (found.size != modelIds.size) fieldError("modelIds", Metadata.Errors.FAVORITES_MODEL_NOT_FOUND)
        val current = favorites.findAllByOrderByPositionAsc().associateBy { it.model.id!! }
        for (favorite in current.values) {
            if (favorite.model.id !in found) favorites.delete(favorite)
        }
        favorites.flush()
        for ((index, id) in modelIds.withIndex()) {
            val favorite = current[id]
            if (favorite == null) {
                favorites.save(FavoriteModel(found.getValue(id), index))
            } else {
                favorite.position = index
            }
        }
        favorites.flush()
        return favorites()
    }

    private fun Brand.view() = BrandView(id!!, name, sort, visible, version)

    private fun DeviceModel.view() =
        ModelView(id!!, brand.id!!, brand.name, name, slug, sort, visible, aliases.map { it.alias }.sorted(), version)

    private fun RepairService.view() = ServiceView(id!!, name, sort, visible, symptom, choiceGroup, version)
}
