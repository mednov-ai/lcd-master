package ru.lcdmaster.catalog.entity

import jakarta.persistence.CascadeType
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.GeneratedValue
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.OneToMany
import jakarta.persistence.OneToOne
import jakarta.persistence.Table
import jakarta.persistence.Version
import ru.lcdmaster.common.entity.DeviceType
import org.hibernate.annotations.UuidGenerator
import java.util.UUID

@Entity
@Table(name = "brand")
class Brand(
    @Column(nullable = false) var name: String,
    @Column(nullable = false) var sort: Int = 0,
    @Column(nullable = false) var visible: Boolean = true,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null
    @Version var version: Long = 0
}

@Entity
@Table(name = "device_model")
class DeviceModel(
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "brand_id") var brand: Brand,
    @Enumerated(EnumType.STRING) @Column(name = "device_type", nullable = false) var deviceType: DeviceType,
    @Column(nullable = false) var name: String,
    @Column(nullable = false) var slug: String,
    @Column(nullable = false) var sort: Int = 0,
    @Column(nullable = false) var visible: Boolean = true,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null
    @Version var version: Long = 0

    @OneToMany(mappedBy = "model", cascade = [CascadeType.ALL], orphanRemoval = true)
    var aliases: MutableSet<ModelAlias> = linkedSetOf()

    /** Full name for customers, e.g. "Apple iPhone 13". */
    val fullName: String get() = "${brand.name} $name"

    fun replaceAliases(values: Collection<String>) {
        // Lowercase alias -> alias as typed; the first spelling wins.
        val wanted = linkedMapOf<String, String>()
        for (value in values) {
            val alias = value.trim()
            if (alias.isNotEmpty()) wanted.putIfAbsent(alias.lowercase(), alias)
        }
        val iterator = aliases.iterator()
        while (iterator.hasNext()) {
            if (iterator.next().alias.lowercase() !in wanted) iterator.remove()
        }
        val existing = mutableSetOf<String>()
        for (alias in aliases) existing.add(alias.alias.lowercase())
        for ((key, alias) in wanted) {
            if (key !in existing) aliases.add(ModelAlias(this, alias))
        }
    }
}

@Entity
@Table(name = "model_alias")
class ModelAlias(
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "model_id") var model: DeviceModel,
    @Column(nullable = false) var alias: String,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null
}

@Entity
@Table(name = "repair_service")
class RepairService(
    @Enumerated(EnumType.STRING) @Column(name = "device_type", nullable = false) var deviceType: DeviceType,
    @Column(nullable = false) var name: String,
    @Column(nullable = false) var sort: Int = 0,
    @Column(nullable = false) var visible: Boolean = true,
    /** Caption of the "What happened?" button on the site that ticks this service; null means no button. */
    @Column var symptom: String? = null,
    /**
     * "One of" group: on the site only one visible service of a device type with the same group can be ticked.
     * Null means the service excludes nothing.
     */
    @Column(name = "choice_group") var choiceGroup: String? = null,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null
    @Version var version: Long = 0
}

@Entity
@Table(name = "model_price")
class ModelPrice(
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "model_id") var model: DeviceModel,
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "service_id") var service: RepairService,
    @Column(name = "price_rub") var priceRub: Int? = null,
    /** The least price, exact after diagnostics: shown as "from". */
    @Column(name = "from_price", nullable = false) var fromPrice: Boolean = false,
    /** Repair time in minutes; null when not set. */
    @Column(name = "duration_minutes") var durationMinutes: Int? = null,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null
    @Version var version: Long = 0
}

@Entity
@Table(name = "favorite_model")
class FavoriteModel(
    @OneToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "model_id") var model: DeviceModel,
    @Column(nullable = false) var position: Int,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null
}
