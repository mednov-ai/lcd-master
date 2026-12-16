package ru.lcdmaster.requests.repo

import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import ru.lcdmaster.requests.entity.CancelReason
import ru.lcdmaster.requests.entity.MessageTemplate
import ru.lcdmaster.requests.entity.TemplateKind
import ru.lcdmaster.requests.entity.RepairRequest
import ru.lcdmaster.requests.entity.RepairRequestItem
import ru.lcdmaster.requests.entity.RequestEvent
import ru.lcdmaster.requests.entity.RequestSource
import ru.lcdmaster.requests.entity.RequestStatus
import ru.lcdmaster.dto.ContactChannel
import java.time.Instant
import java.util.UUID

interface RepairRequestRepository : JpaRepository<RepairRequest, UUID> {
    fun findAllByOrderByCreatedAtDesc(pageable: Pageable): Page<RepairRequest>

    fun findAllByStatusOrderByCreatedAtDesc(status: RequestStatus, pageable: Pageable): Page<RepairRequest>

    @EntityGraph(attributePaths = ["items"])
    fun findAllWithItemsByIdInOrderByCreatedAtDesc(ids: Collection<UUID>): List<RepairRequest>

    fun countByStatus(status: RequestStatus): Long

    /** Waiting requests, the nearest visit first. */
    fun findAllByStatusOrderByVisitAtAsc(status: RequestStatus, pageable: Pageable): Page<RepairRequest>

    fun countByStatusAndVisitAtGreaterThanEqualAndVisitAtLessThan(
        status: RequestStatus,
        from: Instant,
        to: Instant,
    ): Long

    /** The new request that waits longest. */
    fun findFirstByStatusOrderByCreatedAtAsc(status: RequestStatus): RepairRequest?

    /** "Did not come": the visit is before [before] and nobody has contacted the customer since the visit time. */
    @Query(
        "select r from RepairRequest r where r.status = :status and r.visitAt < :before " +
            "and (r.lastContactAt is null or r.lastContactAt < r.visitAt) order by r.visitAt",
    )
    fun noShows(
        @Param("status") status: RequestStatus,
        @Param("before") before: Instant,
        pageable: Pageable,
    ): List<RepairRequest>

    /** In work with neither a status change nor a contact since [before]. */
    @Query(
        "select r from RepairRequest r where r.status = :status and r.statusChangedAt < :before " +
            "and (r.lastContactAt is null or r.lastContactAt < :before) order by r.statusChangedAt",
    )
    fun silent(
        @Param("status") status: RequestStatus,
        @Param("before") before: Instant,
        pageable: Pageable,
    ): List<RepairRequest>

    /** Refused for [reason] since [since], and nobody has contacted the customer after the refusal. */
    @Query(
        "select r from RepairRequest r where r.status = :status and r.cancelReason = :reason " +
            "and r.statusChangedAt >= :since " +
            "and (r.lastContactAt is null or r.lastContactAt < r.statusChangedAt) order by r.statusChangedAt desc",
    )
    fun refusedFor(
        @Param("status") status: RequestStatus,
        @Param("reason") reason: CancelReason,
        @Param("since") since: Instant,
        pageable: Pageable,
    ): List<RepairRequest>

    /** Requests of a period for the response speed report: small rows, no items. */
    @Query(
        "select new ru.lcdmaster.requests.repo.ResponseRow(r.id, r.createdAt, r.source, r.modelName, " +
            "r.firstResponseAt, r.firstResponseById, r.firstResponseByName, r.firstResponseChannel) " +
            "from RepairRequest r where r.createdAt >= :from and r.createdAt < :to",
    )
    fun responses(@Param("from") from: Instant, @Param("to") to: Instant): List<ResponseRow>
}

/** A request as the response speed report sees it. */
data class ResponseRow(
    val id: UUID,
    val createdAt: Instant,
    val source: RequestSource,
    val modelName: String?,
    val firstResponseAt: Instant?,
    val firstResponseById: UUID?,
    val firstResponseByName: String?,
    val firstResponseChannel: ContactChannel?,
)

interface RequestEventRepository : JpaRepository<RequestEvent, UUID> {
    fun findAllByRequestIdOrderByCreatedAtDesc(requestId: UUID): List<RequestEvent>
}

interface RepairRequestItemRepository : JpaRepository<RepairRequestItem, UUID> {
    fun existsByServiceId(serviceId: UUID): Boolean
}

interface MessageTemplateRepository : JpaRepository<MessageTemplate, UUID> {
    fun findAllByOrderByKind(): List<MessageTemplate>

    fun findByKind(kind: TemplateKind): MessageTemplate?
}
