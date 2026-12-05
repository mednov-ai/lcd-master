package ru.lcdmaster.telegram.repo

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import ru.lcdmaster.telegram.entity.TgUser
import ru.lcdmaster.telegram.entity.TgUserOrder

interface TgUserRepository : JpaRepository<TgUser, UUID> {
    fun findByTelegramUserId(telegramUserId: Long): TgUser?
}

interface TgUserOrderRepository : JpaRepository<TgUserOrder, UUID> {
    fun findAllByUserIdOrderByOpenedAtDesc(userId: UUID): List<TgUserOrder>

    fun findByUserIdAndTrackingCode(userId: UUID, trackingCode: String): TgUserOrder?
}
