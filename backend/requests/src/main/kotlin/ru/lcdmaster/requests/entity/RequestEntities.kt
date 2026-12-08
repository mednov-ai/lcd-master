package ru.lcdmaster.requests.entity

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
import org.hibernate.annotations.UuidGenerator
import java.util.UUID

enum class RequestStatus { NEW, IN_PROGRESS, DONE, CANCELLED }

/** Where the request came from. */
enum class RequestSource { SITE, TELEGRAM }

@Entity
@Table(name = "repair_request")
class RepairRequest(
    @Column(name = "phone", nullable = false) var phone: String,
    @Column(name = "customer_name") var customerName: String?,
    @Column(name = "comment") var comment: String?,
    @Column(name = "model_id") var modelId: UUID?,
    @Column(name = "model_name") var modelName: String?,
    @Column(name = "created_at", nullable = false) var createdAt: Instant,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null
    @Version var version: Long = 0

    @Enumerated(EnumType.STRING) @Column(nullable = false) var status: RequestStatus = RequestStatus.NEW

    @Column(name = "status_changed_at", nullable = false) var statusChangedAt: Instant = createdAt

    @Enumerated(EnumType.STRING) @Column(nullable = false) var source: RequestSource = RequestSource.SITE

    /** Order made from this request at the counter. */
    @Column(name = "order_id") var orderId: UUID? = null

    @OneToMany(mappedBy = "request", cascade = [CascadeType.ALL], orphanRemoval = true)
    @OrderBy("position")
    var items: MutableList<RepairRequestItem> = mutableListOf()
}

/** Service in a request: name and price are frozen at submission time. */
@Entity
@Table(name = "repair_request_item")
class RepairRequestItem(
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "request_id") var request: RepairRequest,
    @Column(name = "service_id") var serviceId: UUID?,
    @Column(name = "service_name", nullable = false) var serviceName: String,
    @Column(name = "price_rub") var priceRub: Int?,
    @Column(nullable = false) var position: Int,
    /** The price is the least one, shown as "from". */
    @Column(name = "from_price", nullable = false) var fromPrice: Boolean = false,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null
}
