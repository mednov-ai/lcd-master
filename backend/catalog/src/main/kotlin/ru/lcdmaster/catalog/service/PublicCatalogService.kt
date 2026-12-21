package ru.lcdmaster.catalog.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.contract.CatalogSnapshots
import ru.lcdmaster.dto.PriceSnapshot
import ru.lcdmaster.dto.SnapshotItem
import ru.lcdmaster.catalog.repo.BrandRepository
import ru.lcdmaster.catalog.repo.DeviceModelRepository
import ru.lcdmaster.catalog.repo.FavoriteModelRepository
import ru.lcdmaster.catalog.repo.ModelPriceRepository
import ru.lcdmaster.catalog.repo.RepairServiceRepository
import ru.lcdmaster.catalog.dto.CatalogView
import ru.lcdmaster.catalog.dto.ModelPricesView
import ru.lcdmaster.catalog.dto.PublicBrand
import ru.lcdmaster.catalog.dto.PublicModel
import ru.lcdmaster.catalog.dto.PublicPrice
import ru.lcdmaster.catalog.entity.DeviceModel
import ru.lcdmaster.common.error.fieldError
import ru.lcdmaster.common.error.notFound
import ru.lcdmaster.catalog.Metadata
import java.util.UUID

@Service
@Transactional(readOnly = true)
class PublicCatalogService(
    private val brands: BrandRepository,
    private val models: DeviceModelRepository,
    private val services: RepairServiceRepository,
    private val prices: ModelPriceRepository,
    private val favorites: FavoriteModelRepository,
    private val searchWords: SearchWordService,
) : CatalogSnapshots {

    fun catalog(): CatalogView {
        val visibleBrands = brands.findAllByVisibleTrueOrderBySortAscNameAsc()
        val visibleModels = models.findAllByVisibleTrueAndBrandVisibleTrueOrderBySortAscNameAsc()
        val favoriteSlugs = favorites.findAllByOrderByPositionAsc()
            .map { it.model }
            .filter { it.visible && it.brand.visible }
            .map { it.slug }
        return CatalogView(
            brands = visibleBrands.map { PublicBrand(it.id!!, it.name) },
            models = visibleModels.map { publicModel(it) },
            favorites = favoriteSlugs,
            spellings = searchWords.spellingsOf(visibleBrands, visibleModels),
        )
    }

    private fun publicModel(model: DeviceModel): PublicModel {
        val aliases = model.aliases.map { it.alias }.sorted()
        return PublicModel(model.id!!, model.slug, model.name, model.brand.id!!, aliases)
    }

    fun prices(slug: String): ModelPricesView {
        val model = models.findBySlugAndVisibleTrueAndBrandVisibleTrue(slug)
            ?: notFound(Metadata.Errors.MODEL_NOT_FOUND)
        val rows = priceRows(model)
        return ModelPricesView(model.slug, model.name, model.brand.name, model.deviceType, rows)
    }

    private fun priceRows(model: DeviceModel): List<PublicPrice> {
        val byService = prices.findAllByModelId(model.id!!).associateBy { it.service.id }
        val rows = services.findAllByDeviceTypeAndVisibleTrueOrderBySortAscNameAsc(model.deviceType).map { s ->
            val p = byService[s.id]
            PublicPrice(
                serviceId = s.id!!,
                name = s.name,
                priceRub = p?.priceRub,
                fromPrice = p?.fromPrice ?: false,
                durationMinutes = p?.durationMinutes,
                symptom = s.symptom,
                choiceGroup = s.choiceGroup,
            )
        }
        return rows
    }

    override fun snapshot(modelSlug: String, serviceIds: List<UUID>): PriceSnapshot {
        val model = models.findBySlugAndVisibleTrueAndBrandVisibleTrue(modelSlug)
            ?: fieldError("modelSlug", Metadata.Errors.SNAPSHOT_MODEL_NOT_FOUND)
        return snapshotOf(model, serviceIds)
    }

    override fun snapshotById(modelId: UUID, serviceIds: List<UUID>): PriceSnapshot {
        val model = models.findById(modelId).orElse(null)
            ?: fieldError("modelId", Metadata.Errors.SNAPSHOT_MODEL_NOT_FOUND)
        return snapshotOf(model, serviceIds)
    }

    private fun snapshotOf(model: DeviceModel, serviceIds: List<UUID>): PriceSnapshot {
        val byId = priceRows(model).associateBy { it.serviceId }
        val items = serviceIds.distinct().map { id ->
            val row = byId[id] ?: fieldError("serviceIds", Metadata.Errors.SNAPSHOT_SERVICE_UNAVAILABLE)
            SnapshotItem(row.serviceId, row.name, row.priceRub, row.fromPrice)
        }
        return PriceSnapshot(model.id!!, model.fullName, items)
    }
}
