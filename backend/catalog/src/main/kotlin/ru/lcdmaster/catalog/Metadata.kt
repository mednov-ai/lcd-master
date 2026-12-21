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
        /** Two services of one device type with the same symptom (case ignored). */
        const val SERVICE_SYMPTOM_DUPLICATE = "catalog.service.symptom-duplicate"
        const val TARIFF_DUPLICATE_SERVICE = "catalog.tariff.duplicate-service"
        const val GRID_MODEL_OTHER_BRAND = "catalog.grid.model-other-brand"
        const val GRID_SERVICE_OTHER_TYPE = "catalog.grid.service-other-type"
        const val GRID_DUPLICATE_CELL = "catalog.grid.duplicate-cell"
        /** Repair time out of range: from 1 minute to [Limits.DURATION_MAX_HOURS] hours. */
        const val DURATION_RANGE = "catalog.duration.range"
        const val FROM_WITHOUT_PRICE = "catalog.price.from-without-price"
        const val SHEET_UNREADABLE = "catalog.sheet.error.unreadable"
        const val SHEET_TOO_BIG = "catalog.sheet.error.too-big"
        const val SHEET_TOO_MANY_ROWS = "catalog.sheet.error.too-many-rows"
        const val SHEET_HAS_ERRORS = "catalog.sheet.error.has-errors"
        const val SHEET_UNKNOWN_TYPE = "catalog.sheet.error.unknown-type"
        const val SHEET_COLUMN_MISSING = "catalog.sheet.error.column-missing"
        const val SHEET_COLUMN_TWICE = "catalog.sheet.error.column-twice"
        const val SHEET_UNKNOWN_SERVICE = "catalog.sheet.error.unknown-service"
        const val SHEET_PRICE_NOT_NUMBER = "catalog.sheet.error.price-not-number"
        const val SHEET_PRICE_NEGATIVE = "catalog.sheet.error.price-negative"
        const val SHEET_PRICE_TOO_BIG = "catalog.sheet.error.price-too-big"
        const val SHEET_DURATION_BAD = "catalog.sheet.error.duration-bad"
        const val SHEET_BRAND_MISSING = "catalog.sheet.error.brand-missing"
        const val SHEET_MODELS_MISSING = "catalog.sheet.error.models-missing"
        const val SHEET_NAME_TOO_LONG = "catalog.sheet.error.name-too-long"
        const val SHEET_MODEL_TWICE = "catalog.sheet.error.model-twice"
        const val SHEET_MODEL_OTHER_TYPE = "catalog.sheet.error.model-other-type"
        const val SHEET_FAVORITE_UNKNOWN = "catalog.sheet.error.favorite-unknown"
        const val SHEET_FAVORITE_TWICE = "catalog.sheet.error.favorite-twice"
        const val FAVORITES_LIMIT = "catalog.favorites.limit"
        const val FAVORITES_DUPLICATE = "catalog.favorites.duplicate"
        const val FAVORITES_MODEL_NOT_FOUND = "catalog.favorites.model-not-found"
        const val SEARCH_WORD_NOT_FOUND = "catalog.search-word.not-found"
        /** The same spelling twice in one word (case and the two Russian e letters ignored). */
        const val SEARCH_WORD_DUPLICATE = "catalog.search-word.duplicate"
        /** A spelling must be Russian letters, spaces and hyphens. */
        const val SEARCH_WORD_LETTERS = "catalog.search-word.letters"
        const val SNAPSHOT_MODEL_NOT_FOUND = "request.model.not-found"
        const val SNAPSHOT_SERVICE_UNAVAILABLE = "request.service.unavailable"
    }

    object Favorites {
        /** Most models in the "most repaired" list. */
        const val MAX = 12
    }

    /** The price sheet (.xlsx): its limits and the message codes of its sheet and column names. */
    object Sheet {
        const val MAX_BYTES = 2L * 1024 * 1024
        const val MAX_ROWS = 5_000
        const val FILE_NAME = "lcd-master-prices.xlsx"
        const val CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        /** Several models in one row are listed with this separator. */
        const val NAME_SEPARATOR = ";"
        /** A new model this close (edits, spaces and case ignored) to an existing one is reported as similar. */
        const val SIMILAR_DISTANCE = 2
        /** Width of the name columns, in characters. */
        const val NAME_WIDTH = 34
        const val CELL_WIDTH = 14
        const val PRICES = "catalog.sheet.prices"
        const val DURATIONS = "catalog.sheet.durations"
        const val FAVORITES = "catalog.sheet.favorites"
        const val BRAND = "catalog.sheet.column.brand"
        const val MODELS = "catalog.sheet.column.models"
        const val MODEL = "catalog.sheet.column.model"
        /** A column of files downloaded before the demo mark was dropped: skipped on upload. */
        const val LEGACY_DEMO_COLUMN = "catalog.sheet.column.legacy-demo"
        /** The word of the "from" mark before a price: "from 4500". */
        const val FROM = "catalog.sheet.from"
        /** Number format of the hours on a time sheet: 0.5, 2. */
        const val HOURS_FORMAT = "0.##"
        /** Device type names in sheet titles: the prefix is completed with the type, e.g. PHONE. */
        const val TYPE_PREFIX = "catalog.sheet.type."
    }

    /** Russian spellings of the Latin words of catalog names, for the search (specs/catalog-admin). */
    object Search {
        /** A word is a run of Latin letters of a lowercased name: "galaxy" of "Galaxy A55". */
        const val WORD_PATTERN = "[a-z]+"
        /** Shorter runs ("a" of "A55") are model codes, left to the site's look-alike letters. */
        const val WORD_MIN = 2
        const val WORD_MAX = 40
        const val SPELLINGS_MAX = 10
        const val SPELLING_MAX = 40
        /** Russian letters (with both e letters), spaces and hyphens. */
        const val SPELLING_PATTERN = """^[\u0430-\u044f\u0451\u0410-\u042f\u0401 -]+$"""
        /** The rules give at most this many spellings of one word. */
        const val RULE_VARIANTS_MAX = 4
        /** Established spellings: Latin word -> Russian spellings. */
        const val KNOWN = "search/ru-spellings.json"
        /** Letter rules of the transliteration. */
        const val RULES = "search/translit.json"
    }

    /** Field limits of admin forms. */
    object Limits {
        const val BRAND_NAME_MAX = 80
        const val MODEL_NAME_MAX = 120
        const val ALIASES_MAX = 20
        const val ALIAS_MAX = 120
        const val SERVICE_NAME_MAX = 120
        /** A symptom is a short button caption ("broken screen"), not a sentence. */
        const val SERVICE_SYMPTOM_MAX = 24
        /** A "one of" group is a short label the admin sees, like a symptom. */
        const val SERVICE_CHOICE_GROUP_MAX = 24
        const val DURATION_MAX_HOURS = 720
        const val MINUTES_IN_HOUR = 60
        const val DURATION_MIN_MINUTES = 1L
        const val DURATION_MAX_MINUTES = 43_200L
        const val PRICE_MIN = 0L
        const val PRICE_MAX = 1_000_000L
    }
}
