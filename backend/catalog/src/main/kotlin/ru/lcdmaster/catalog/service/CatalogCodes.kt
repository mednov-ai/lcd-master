package ru.lcdmaster.catalog.service

/** Message codes of the catalog module (texts in messages.properties). */
object CatalogCodes {
    const val BRAND_NOT_FOUND = "catalog.brand.not-found"
    const val BRAND_DUPLICATE = "catalog.brand.duplicate"
    const val BRAND_IN_USE = "catalog.brand.in-use"
    const val MODEL_NOT_FOUND = "catalog.model.not-found"
    const val MODEL_DUPLICATE = "catalog.model.duplicate"
    const val SERVICE_NOT_FOUND = "catalog.service.not-found"
    const val SERVICE_DUPLICATE = "catalog.service.duplicate"
    const val SERVICE_IN_USE = "catalog.service.in-use"
    const val TARIFF_DUPLICATE_SERVICE = "catalog.tariff.duplicate-service"
    const val FAVORITES_LIMIT = "catalog.favorites.limit"
    const val FAVORITES_DUPLICATE = "catalog.favorites.duplicate"
    const val FAVORITES_MODEL_NOT_FOUND = "catalog.favorites.model-not-found"
    const val SNAPSHOT_MODEL_NOT_FOUND = "request.model.not-found"
    const val SNAPSHOT_SERVICE_UNAVAILABLE = "request.service.unavailable"
}
