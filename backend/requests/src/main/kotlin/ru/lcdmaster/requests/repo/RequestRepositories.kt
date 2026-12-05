package ru.lcdmaster.requests.repo

import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import ru.lcdmaster.requests.entity.RepairRequest
import ru.lcdmaster.requests.entity.RepairRequestItem
import ru.lcdmaster.requests.entity.RequestStatus
import java.util.UUID

interface RepairRequestRepository : JpaRepository<RepairRequest, UUID> {
    fun findAllByOrderByCreatedAtDesc(pageable: Pageable): Page<RepairRequest>

    fun findAllByStatusOrderByCreatedAtDesc(status: RequestStatus, pageable: Pageable): Page<RepairRequest>

    @EntityGraph(attributePaths = ["items"])
    fun findAllWithItemsByIdInOrderByCreatedAtDesc(ids: Collection<UUID>): List<RepairRequest>

    fun countByStatus(status: RequestStatus): Long
}

interface RepairRequestItemRepository : JpaRepository<RepairRequestItem, UUID> {
    fun existsByServiceId(serviceId: UUID): Boolean
}
