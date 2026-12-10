package ru.lcdmaster.catalog.repo

import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import ru.lcdmaster.catalog.entity.Brand
import ru.lcdmaster.catalog.entity.DeviceModel
import ru.lcdmaster.catalog.entity.FavoriteModel
import ru.lcdmaster.catalog.entity.ModelPrice
import ru.lcdmaster.catalog.entity.RepairService
import ru.lcdmaster.catalog.entity.SearchWord
import ru.lcdmaster.common.entity.DeviceType
import java.util.UUID

interface BrandRepository : JpaRepository<Brand, UUID> {
    fun findAllByOrderBySortAscNameAsc(): List<Brand>

    fun findAllByVisibleTrueOrderBySortAscNameAsc(): List<Brand>

    fun findByNameIgnoreCase(name: String): Brand?
}

interface DeviceModelRepository : JpaRepository<DeviceModel, UUID> {
    @EntityGraph(attributePaths = ["brand", "aliases"])
    fun findAllByVisibleTrueAndBrandVisibleTrueOrderBySortAscNameAsc(): List<DeviceModel>

    @EntityGraph(attributePaths = ["brand", "aliases"])
    fun findAllByBrandIdOrderBySortAscNameAsc(brandId: UUID): List<DeviceModel>

    @EntityGraph(attributePaths = ["brand", "aliases"])
    fun findWithAliasesById(id: UUID): DeviceModel?

    @EntityGraph(attributePaths = ["brand"])
    fun findBySlugAndVisibleTrueAndBrandVisibleTrue(slug: String): DeviceModel?

    @EntityGraph(attributePaths = ["brand"])
    fun findAllByIdIn(ids: Collection<UUID>): List<DeviceModel>

    @EntityGraph(attributePaths = ["brand"])
    fun findAllByOrderBySortAscNameAsc(): List<DeviceModel>

    /** Every model with its names, for the words of the search. */
    @EntityGraph(attributePaths = ["brand", "aliases"])
    fun findAllWithAliasesBy(): List<DeviceModel>

    fun existsByBrandId(brandId: UUID): Boolean

    fun findByBrandIdAndNameIgnoreCase(brandId: UUID, name: String): DeviceModel?

    fun existsBySlug(slug: String): Boolean
}

interface RepairServiceRepository : JpaRepository<RepairService, UUID> {
    fun findAllByDeviceTypeOrderBySortAscNameAsc(type: DeviceType): List<RepairService>

    fun findAllByDeviceTypeAndVisibleTrueOrderBySortAscNameAsc(type: DeviceType): List<RepairService>

    fun findByDeviceTypeAndNameIgnoreCase(type: DeviceType, name: String): RepairService?

    fun findAllByDeviceTypeInOrderBySortAscNameAsc(types: Collection<DeviceType>): List<RepairService>
}

interface ModelPriceRepository : JpaRepository<ModelPrice, UUID> {
    @EntityGraph(attributePaths = ["service"])
    fun findAllByModelId(modelId: UUID): List<ModelPrice>

    @EntityGraph(attributePaths = ["service"])
    fun findAllByModelIdIn(modelIds: Collection<UUID>): List<ModelPrice>

    fun existsByServiceId(serviceId: UUID): Boolean

}

interface FavoriteModelRepository : JpaRepository<FavoriteModel, UUID> {
    @EntityGraph(attributePaths = ["model", "model.brand"])
    fun findAllByOrderByPositionAsc(): List<FavoriteModel>
}

interface SearchWordRepository : JpaRepository<SearchWord, UUID> {
    fun findAllByOrderByWordAsc(): List<SearchWord>

    fun findAllByWordIn(words: Collection<String>): List<SearchWord>
}
