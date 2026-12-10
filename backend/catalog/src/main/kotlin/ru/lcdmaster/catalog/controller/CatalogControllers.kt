package ru.lcdmaster.catalog.controller

import ru.lcdmaster.catalog.dto.*
import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import ru.lcdmaster.catalog.service.BrandPriceService
import ru.lcdmaster.catalog.service.CatalogAdminService
import ru.lcdmaster.catalog.service.PriceSheetService
import ru.lcdmaster.catalog.service.PublicCatalogService
import ru.lcdmaster.catalog.service.SearchWordService
import org.springframework.http.CacheControl
import org.springframework.http.ContentDisposition
import org.springframework.http.HttpHeaders
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.web.multipart.MultipartFile
import ru.lcdmaster.catalog.Metadata
import ru.lcdmaster.common.Metadata as CommonMetadata
import java.util.UUID

@RestController
@RequestMapping("/api/v1")
class PublicCatalogController(private val catalog: PublicCatalogService) {
    @GetMapping("/catalog") fun catalog(): CatalogView = catalog.catalog()

    @GetMapping("/models/{slug}/prices") fun prices(@PathVariable slug: String): ModelPricesView = catalog.prices(slug)
}

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize(CommonMetadata.Access.ADMIN)
class CatalogAdminController(private val admin: CatalogAdminService, private val grid: BrandPriceService) {
    @PreAuthorize(CommonMetadata.Access.STAFF)
    @GetMapping("/brands") fun brands() = admin.brands()

    @PostMapping("/brands") @ResponseStatus(HttpStatus.CREATED)
    fun createBrand(@Valid @RequestBody input: BrandInput) = admin.createBrand(input)

    @PutMapping("/brands/{id}")
    fun updateBrand(@PathVariable id: UUID, @Valid @RequestBody input: BrandInput) = admin.updateBrand(id, input)

    @DeleteMapping("/brands/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deleteBrand(@PathVariable id: UUID) = admin.deleteBrand(id)

    @PreAuthorize(CommonMetadata.Access.STAFF)
    @GetMapping("/models") fun models(@RequestParam brandId: UUID) = admin.models(brandId)

    @PreAuthorize(CommonMetadata.Access.STAFF)
    @GetMapping("/models/{id}") fun model(@PathVariable id: UUID) = admin.model(id)

    @PostMapping("/models") @ResponseStatus(HttpStatus.CREATED)
    fun createModel(@Valid @RequestBody input: ModelInput) = admin.createModel(input)

    @PutMapping("/models/{id}")
    fun updateModel(@PathVariable id: UUID, @Valid @RequestBody input: ModelInput) = admin.updateModel(id, input)

    @PreAuthorize(CommonMetadata.Access.STAFF)
    @GetMapping("/services") fun services() = admin.services()

    @PostMapping("/services") @ResponseStatus(HttpStatus.CREATED)
    fun createService(@Valid @RequestBody input: ServiceInput) = admin.createService(input)

    @PutMapping("/services/{id}")
    fun updateService(@PathVariable id: UUID, @Valid @RequestBody input: ServiceInput) = admin.updateService(id, input)

    @DeleteMapping("/services/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deleteService(@PathVariable id: UUID) = admin.deleteService(id)

    @PreAuthorize(CommonMetadata.Access.STAFF)
    @GetMapping("/models/{id}/tariffs") fun tariffs(@PathVariable id: UUID) = admin.tariffs(id)

    @PutMapping("/models/{id}/tariffs")
    fun saveTariffs(@PathVariable id: UUID, @Valid @RequestBody update: TariffUpdate) = admin.saveTariffs(id, update)

    @PreAuthorize(CommonMetadata.Access.STAFF)
    @GetMapping("/brands/{id}/prices") fun brandPrices(@PathVariable id: UUID) = grid.grid(id)

    @PutMapping("/brands/{id}/prices")
    fun saveBrandPrices(@PathVariable id: UUID, @Valid @RequestBody update: GridUpdate) = grid.save(id, update)

    @PreAuthorize(CommonMetadata.Access.STAFF)
    @GetMapping("/favorites") fun favorites() = admin.favorites()

    @PutMapping("/favorites") fun saveFavorites(@Valid @RequestBody input: FavoritesInput) = admin.saveFavorites(input.modelIds!!)
}

/** The price sheet .xlsx (specs/price-sheet): administrators only. */
@RestController
@RequestMapping("/api/v1/admin/prices/sheet")
@PreAuthorize(CommonMetadata.Access.ADMIN)
class PriceSheetController(private val sheet: PriceSheetService) {
    @GetMapping
    fun download(): ResponseEntity<ByteArray> {
        val disposition = ContentDisposition.attachment().filename(Metadata.Sheet.FILE_NAME).build()
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(Metadata.Sheet.CONTENT_TYPE))
            .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
            .cacheControl(CacheControl.noStore())
            .body(sheet.download())
    }

    @PostMapping("/check", consumes = [MediaType.MULTIPART_FORM_DATA_VALUE])
    fun check(@RequestParam("file") file: MultipartFile): SheetReport = sheet.check(file.bytes)

    @PostMapping("/apply", consumes = [MediaType.MULTIPART_FORM_DATA_VALUE])
    fun apply(@RequestParam("file") file: MultipartFile, @RequestParam("revision") revision: String): SheetApplied =
        sheet.apply(file.bytes, revision)
}

/** Russian spellings of the words of catalog names (specs/catalog-admin): every employee reads, administrators edit. */
@RestController
@RequestMapping("/api/v1/admin/search-words")
@PreAuthorize(CommonMetadata.Access.ADMIN)
class SearchWordController(private val words: SearchWordService) {
    @PreAuthorize(CommonMetadata.Access.STAFF)
    @GetMapping fun list(): List<SearchWordView> = words.list()

    @PutMapping("/{id}")
    fun update(@PathVariable id: UUID, @Valid @RequestBody input: SearchWordInput): SearchWordView =
        words.update(id, input)

    @PostMapping("/{id}/reset")
    fun reset(@PathVariable id: UUID, @Valid @RequestBody input: SearchWordReset): SearchWordView =
        words.reset(id, input.version!!)
}
