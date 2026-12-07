package ru.lcdmaster.catalog.service

import org.springframework.stereotype.Component
import ru.lcdmaster.catalog.Metadata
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
import ru.lcdmaster.common.entity.DeviceType
import ru.lcdmaster.common.service.Messages
import java.security.MessageDigest
import java.util.HexFormat

/** Names in the sheet are matched without case and extra spaces: "iphone  13 " is "iPhone 13". */
fun sheetKey(name: String): String = name.trim().replace(Regex("\\s+"), " ").lowercase()

/** The whole catalog as the price sheet sees it, read once per export, check or apply. */
class PriceSheetCatalog(
    val brands: List<Brand>,
    val models: List<DeviceModel>,
    val services: List<RepairService>,
    val prices: List<ModelPrice>,
    val favorites: List<FavoriteModel>,
) {
    private val priceByCell = prices.associateBy { it.model.id!! to it.service.id!! }

    fun price(model: DeviceModel, service: RepairService): ModelPrice? = priceByCell[model.id!! to service.id!!]

    fun servicesOf(type: DeviceType): List<RepairService> = services.filter { it.deviceType == type }

    fun brandByName(name: String): Brand? = brands.firstOrNull { sheetKey(it.name) == sheetKey(name) }

    fun model(brand: Brand, name: String): DeviceModel? =
        models.firstOrNull { it.brand.id == brand.id && sheetKey(it.name) == sheetKey(name) }

    /**
     * Fingerprint of everything the sheet reads: any saved price, model, brand, service or favorite changes it.
     * A file checked against one revision is applied only while the catalog still has it.
     */
    val revision: String by lazy {
        val lines = mutableListOf<String>()
        for (brand in brands) lines.add("b:${brand.id}:${brand.version}")
        for (model in models) lines.add("m:${model.id}:${model.version}")
        for (service in services) lines.add("s:${service.id}:${service.version}")
        for (price in prices) lines.add("p:${price.id}:${price.version}")
        for (favorite in favorites) lines.add("f:${favorite.model.id}:${favorite.position}")
        lines.sort()
        val digest = MessageDigest.getInstance("SHA-256").digest(lines.joinToString("\n").toByteArray())
        HexFormat.of().formatHex(digest)
    }
}

/** Reads the catalog for the price sheet and names its sheets and columns. */
@Component
class PriceSheetCatalogs(
    private val brands: BrandRepository,
    private val models: DeviceModelRepository,
    private val services: RepairServiceRepository,
    private val prices: ModelPriceRepository,
    private val favorites: FavoriteModelRepository,
    private val messages: Messages,
) {
    fun load(): PriceSheetCatalog {
        val brandList = brands.findAllByOrderBySortAscNameAsc()
        val brandOrder = brandList.withIndex().associate { (index, brand) -> brand.id!! to index }
        val modelList = models.findAllByOrderBySortAscNameAsc().sortedBy { brandOrder[it.brand.id!!] }
        val serviceList = services.findAll().sortedWith(compareBy({ it.sort }, { it.name }))
        val favoriteList = favorites.findAllByOrderByPositionAsc()
        return PriceSheetCatalog(brandList, modelList, serviceList, prices.findAll(), favoriteList)
    }

    fun text(code: String, vararg args: Any): String = messages.get(code, *args)

    fun typeName(type: DeviceType): String = messages.get(Metadata.Sheet.TYPE_PREFIX + type.name)

    fun pricesTitle(type: DeviceType): String = text(Metadata.Sheet.PRICES, typeName(type))

    fun durationsTitle(type: DeviceType): String = text(Metadata.Sheet.DURATIONS, typeName(type))
}
