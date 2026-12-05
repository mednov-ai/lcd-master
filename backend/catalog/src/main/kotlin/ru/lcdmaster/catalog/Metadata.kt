package ru.lcdmaster.catalog

/** Constants of the catalog module. Texts for codes live in messages.properties. */
object Metadata {
    object Errors {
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

    object Favorites {
        /** Most models in the "most repaired" list. */
        const val MAX = 12
    }

    /** Field limits of admin forms. */
    object Limits {
        const val BRAND_NAME_MAX = 80
        const val MODEL_NAME_MAX = 120
        const val ALIASES_MAX = 20
        const val ALIAS_MAX = 120
        const val SERVICE_NAME_MAX = 120
        const val DURATION_MAX = 60
        const val PRICE_MIN = 0L
        const val PRICE_MAX = 1_000_000L
    }

    object Validation {
        const val PRICE_MIN = "validation.price.min"
        const val PRICE_MAX = "validation.price.max"
    }
}
