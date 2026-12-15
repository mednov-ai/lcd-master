package ru.lcdmaster.push.repo

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import ru.lcdmaster.push.entity.PushSubscription

interface PushSubscriptionRepository : JpaRepository<PushSubscription, UUID> {
    fun findByEndpoint(endpoint: String): PushSubscription?

    fun findAllByAccountIdOrderByCreatedAtAsc(accountId: UUID): List<PushSubscription>

    fun findAllByOrderByCreatedAtAsc(): List<PushSubscription>
}
