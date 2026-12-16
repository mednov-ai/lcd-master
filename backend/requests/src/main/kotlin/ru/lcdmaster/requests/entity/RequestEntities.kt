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
import org.hibernate.annotations.OptimisticLock
import org.hibernate.annotations.UuidGenerator
import ru.lcdmaster.dto.ContactChannel
import java.util.UUID

/**
 * Way of a request (specs/repair-requests): taken, waiting for the customer, refused or made into an order.
 * DONE is reached only by an order; CANCELLED is the refusal, it can be reopened.
 */
enum class RequestStatus {
    NEW,
    IN_PROGRESS,
    WAITING,
    DONE,
    CANCELLED;

    /** Statuses a staff action may move the request to; WAITING to WAITING moves the visit. */
    fun next(): Set<RequestStatus> = when (this) {
        NEW -> setOf(IN_PROGRESS, WAITING, CANCELLED)
        IN_PROGRESS -> setOf(WAITING, CANCELLED)
        WAITING -> setOf(WAITING, CANCELLED)
        CANCELLED -> setOf(IN_PROGRESS)
        DONE -> emptySet()
    }

    /** An order can be made from an open request only. */
    val open: Boolean get() = this == NEW || this == IN_PROGRESS || this == WAITING
}

/** Why a request was refused; OTHER needs a comment. */
enum class CancelReason { NO_ANSWER, TOO_EXPENSIVE, CHANGED_MIND, SPAM, OTHER }

/**
 * A history record: a note of an employee, a status change, a press of a contact button
 * or the creation of a request by an employee.
 */
enum class RequestEventKind { NOTE, STATUS, CONTACT, CREATED }

/** Where a history record came from. */
enum class RequestEventVia { ADMIN, TELEGRAM }

/** Where the request came from: the site, the old Telegram form, or an employee for a call, a message or a visit. */
enum class RequestSource {
    SITE,
    TELEGRAM,
    CALL,
    MESSAGE,
    WALK_IN;

    /** Made by an employee who has already answered the customer. */
    val manual: Boolean get() = this == CALL || this == MESSAGE || this == WALK_IN
}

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

    /** Account name of the employee who took the request into work, in the admin or in Telegram. */
    @Column(name = "taken_by_name") var takenByName: String? = null

    @Column(name = "taken_by_id") var takenById: UUID? = null

    /** The way the customer prefers to be contacted. */
    @Enumerated(EnumType.STRING) @Column(name = "contact_channel") var contactChannel: ContactChannel? = null

    /** The first answer to the customer (specs/response-speed); written once, never changed. */
    @Column(name = "first_response_at") var firstResponseAt: Instant? = null

    @Column(name = "first_response_by_id") var firstResponseById: UUID? = null

    @Column(name = "first_response_by_name") var firstResponseByName: String? = null

    @Enumerated(EnumType.STRING) @Column(name = "first_response_channel")
    var firstResponseChannel: ContactChannel? = null

    /** The last press of a contact button; not an edit of the request, so other open cards stay current. */
    @OptimisticLock(excluded = true) @Column(name = "last_contact_at") var lastContactAt: Instant? = null

    @OptimisticLock(excluded = true) @Enumerated(EnumType.STRING) @Column(name = "last_contact_channel")
    var lastContactChannel: ContactChannel? = null

    /** The visit agreed on the call: when and at which point (the name is a snapshot). */
    @Column(name = "visit_at") var visitAt: Instant? = null

    @Column(name = "visit_point_id") var visitPointId: UUID? = null

    @Column(name = "visit_point_name") var visitPointName: String? = null

    @Enumerated(EnumType.STRING) @Column(name = "cancel_reason") var cancelReason: CancelReason? = null

    @Column(name = "cancel_comment") var cancelComment: String? = null

    /** Order made from this request at the counter. */
    @Column(name = "order_id") var orderId: UUID? = null

    @Column(name = "order_number") var orderNumber: String? = null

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

/** A record of the request history; records are only added, never changed. */
@Entity
@Table(name = "request_event")
class RequestEvent(
    @Column(name = "request_id", nullable = false) var requestId: UUID,
    @Enumerated(EnumType.STRING) @Column(nullable = false) var kind: RequestEventKind,
    @Column(nullable = false) var text: String,
    @Column(name = "author_name", nullable = false) var authorName: String,
    @Enumerated(EnumType.STRING) @Column(nullable = false) var via: RequestEventVia,
    @Column(name = "created_at", nullable = false) var createdAt: Instant,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null

    /** The new status of a STATUS record. */
    @Enumerated(EnumType.STRING) @Column var status: RequestStatus? = null

    /** The way of a CONTACT record. */
    @Enumerated(EnumType.STRING) @Column var channel: ContactChannel? = null
}
