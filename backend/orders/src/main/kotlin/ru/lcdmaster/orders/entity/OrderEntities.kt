package ru.lcdmaster.orders.entity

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
import jakarta.persistence.OrderBy
import jakarta.persistence.Table
import jakarta.persistence.Version
import java.time.Instant
import java.util.UUID
import org.hibernate.annotations.OptimisticLock
import org.hibernate.annotations.UuidGenerator
import ru.lcdmaster.dto.ContactChannel

/** Shop where devices are accepted and issued. Filled by the migration from AGENTS.md. */
@Entity
@Table(name = "shop_point")
class ShopPoint(
    @Column(nullable = false) var name: String,
    @Column(nullable = false) var address: String,
    @Column var phone: String?,
    @Column(nullable = false) var position: Int,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null
}

/** Customer is found by phone in the +7XXXXXXXXXX form. */
@Entity
@Table(name = "customer")
class Customer(
    @Column(nullable = false, unique = true) var phone: String,
    @Column var name: String?,
    @Column(name = "created_at", nullable = false) var createdAt: Instant,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null
}

@Entity
@Table(name = "repair_order")
class RepairOrder(
    /** Number for people, like Z-WORD-07 in Russian letters (AGENTS.md); random, unique. */
    @Column(nullable = false, unique = true) var number: String,
    /** Secret code of the tracking link: 16 random bytes in base64url. */
    @Column(name = "tracking_code", nullable = false, unique = true) var trackingCode: String,
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "customer_id") var customer: Customer,
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "point_id") var point: ShopPoint,
    @Column(name = "model_id") var modelId: UUID?,
    @Column(name = "device_name", nullable = false) var deviceName: String,
    @Column(nullable = false) var problem: String,
    @Column(name = "created_at", nullable = false) var createdAt: Instant,
    @Column(name = "created_by_name", nullable = false) var createdByName: String,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null
    @Version var version: Long = 0

    @Enumerated(EnumType.STRING) @Column(nullable = false) var status: OrderStatus = OrderStatus.ACCEPTED

    @Column(name = "status_changed_at", nullable = false) var statusChangedAt: Instant = createdAt

    @Column(name = "master_id") var masterId: UUID? = null
    @Column(name = "master_name") var masterName: String? = null

    @Column var imei: String? = null
    @Column var appearance: String? = null
    @Column var kit: String? = null
    @Column var diagnosis: String? = null
    @Column var comment: String? = null
    @Column(name = "due_at") var dueAt: Instant? = null

    /** Total of the services at acceptance; growth above it needs the customer's approval. */
    @Column(name = "preliminary_rub") var preliminaryRub: Int? = null
    @Column(name = "agreed_rub") var agreedRub: Int? = null
    @Column(name = "agreed_at") var agreedAt: Instant? = null
    @Column(name = "agreed_by_name") var agreedByName: String? = null

    @Column(name = "issued_at") var issuedAt: Instant? = null
    @Column(name = "paid_rub") var paidRub: Int? = null
    @Column(name = "warranty_days") var warrantyDays: Int? = null

    @Column(name = "request_id") var requestId: UUID? = null

    /** The way the customer prefers to be contacted (specs/client-contact). */
    @Enumerated(EnumType.STRING) @Column(name = "contact_channel") var contactChannel: ContactChannel? = null

    /** The last press of a contact button; a contact is not an edit, so it does not touch the version. */
    @OptimisticLock(excluded = true) @Column(name = "last_contact_at") var lastContactAt: Instant? = null

    @OneToMany(mappedBy = "order", cascade = [CascadeType.ALL], orphanRemoval = true)
    @OrderBy("position")
    var items: MutableList<RepairOrderItem> = mutableListOf()
}

/** Work in an order: name and catalog price are frozen when added; the price may be changed by hand. */
@Entity
@Table(name = "repair_order_item")
class RepairOrderItem(
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "order_id") var order: RepairOrder,
    @Column(name = "service_id") var serviceId: UUID?,
    @Column(name = "service_name", nullable = false) var serviceName: String,
    @Column(name = "catalog_price_rub") var catalogPriceRub: Int?,
    @Column(name = "price_rub") var priceRub: Int?,
    @Column(nullable = false) var position: Int,
    /** The price is the least one, shown as "from". */
    @Column(name = "from_price", nullable = false) var fromPrice: Boolean = false,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null

    val fromCatalog: Boolean get() = serviceId != null
    val manualPrice: Boolean get() = fromCatalog && priceRub != catalogPriceRub
}

/** Record in the order history. Staff name is a snapshot: it stays readable after the account is renamed. */
@Entity
@Table(name = "order_event")
class OrderEvent(
    @Column(name = "order_id", nullable = false) var orderId: UUID,
    @Enumerated(EnumType.STRING) @Column(nullable = false) var type: OrderEventType,
    @Column(name = "staff_id") var staffId: UUID?,
    @Column(name = "staff_name") var staffName: String?,
    @Column(name = "created_at", nullable = false) var createdAt: Instant,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null

    @Enumerated(EnumType.STRING) @Column(name = "status_from") var statusFrom: OrderStatus? = null
    @Enumerated(EnumType.STRING) @Column(name = "status_to") var statusTo: OrderStatus? = null
    @Column var comment: String? = null

    /** The way of a CONTACT record. */
    @Enumerated(EnumType.STRING) @Column var channel: ContactChannel? = null
}
