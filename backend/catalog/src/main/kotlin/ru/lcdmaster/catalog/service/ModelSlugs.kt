package ru.lcdmaster.catalog.service

import ru.lcdmaster.catalog.entity.DeviceModel
import ru.lcdmaster.catalog.repo.DeviceModelRepository
import ru.lcdmaster.common.util.slugify

/** Address of a model on the site ("apple-iphone-13"); a taken one gets a number ("-2"). */
fun uniqueSlug(models: DeviceModelRepository, model: DeviceModel, brandName: String, name: String): String {
    val base = slugify("$brandName $name").ifEmpty { "model" }
    var slug = base
    var n = 2
    while (slug != model.slug && models.existsBySlug(slug)) slug = "$base-${n++}"
    return slug
}
