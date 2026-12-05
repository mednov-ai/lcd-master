package ru.lcdmaster.catalog.repo

import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import ru.lcdmaster.catalog.entity.Brand
import ru.lcdmaster.catalog.entity.DeviceModel
import ru.lcdmaster.catalog.entity.FavoriteModel
import ru.lcdmaster.catalog.entity.ModelPrice
import ru.lcdmaster.catalog.entity.RepairService
import ru.lcdmaster.common.entity.DeviceType

interface BrandRepository : JpaRepository<Brand, Long> {
    fun findAllByOrderBySortAscNameAsc(): List<Brand>

    fun findAllByVisibleTrueOrderBySortAscNameAsc(): List<Brand>

    fun findByNameIgnoreCase(name: String): Brand?
}

interface DeviceModelRepository : JpaRepository<DeviceModel, Long> {
    @EntityGraph(attributePaths = ["brand", "aliases"])
    fun findAllByVisibleTrueAndBrandVisibleTrueOrderBySortAscNameAsc(): List<DeviceModel>

    @EntityGraph(attributePaths = ["brand", "aliases"])
    fun findAllByBrandIdOrderBySortAscNameAsc(brandId: Long): List<DeviceModel>

    @EntityGraph(attributePaths = ["brand", "aliases"])
    fun findWithAliasesById(id: Long): DeviceModel?

    @EntityGraph(attributePaths = ["brand"])
    fun findBySlugAndVisibleTrueAndBrandVisibleTrue(slug: String): DeviceModel?

    @EntityGraph(attributePaths = ["brand"])
    fun findAllByIdIn(ids: Collection<Long>): List<DeviceModel>

    fun existsByBrandId(brandId: Long): Boolean

    fun findByBrandIdAndNameIgnoreCase(brandId: Long, name: String): DeviceModel?

    fun existsBySlug(slug: String): Boolean
}

interface RepairServiceRepository : JpaRepository<RepairService, Long> {
    fun findAllByDeviceTypeOrderBySortAscNameAsc(type: DeviceType): List<RepairService>

    fun findAllByDeviceTypeAndVisibleTrueOrderBySortAscNameAsc(type: DeviceType): List<RepairService>

    fun findByDeviceTypeAndNameIgnoreCase(type: DeviceType, name: String): RepairService?
}

interface ModelPriceRepository : JpaRepository<ModelPrice, Long> {
    @EntityGraph(attributePaths = ["service"])
    fun findAllByModelId(modelId: Long): List<ModelPrice>

    fun existsByServiceId(serviceId: Long): Boolean

    fun countByDemoTrue(): Long

    /** Number of demo prices that are shown to customers (admin banner). */
    @Query("select count(p) from ModelPrice p where p.demo = true and p.priceRub is not null")
    fun countShownDemoPrices(): Long
}

interface FavoriteModelRepository : JpaRepository<FavoriteModel, Long> {
    @EntityGraph(attributePaths = ["model", "model.brand"])
    fun findAllByOrderByPositionAsc(): List<FavoriteModel>
}
