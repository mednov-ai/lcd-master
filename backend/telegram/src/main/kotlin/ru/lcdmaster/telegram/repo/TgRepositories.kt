package ru.lcdmaster.telegram.repo

import java.util.UUID
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import ru.lcdmaster.telegram.entity.TgStaffLink
import ru.lcdmaster.telegram.entity.TgStaffLinkCode
import ru.lcdmaster.telegram.entity.TgStaffPost
import ru.lcdmaster.telegram.entity.TgUser
import ru.lcdmaster.telegram.entity.TgUserOrder

interface TgUserRepository : JpaRepository<TgUser, UUID> {
    fun findByTelegramUserId(telegramUserId: Long): TgUser?

    fun findAllByPhone(phone: String): List<TgUser>

    fun findAllByChatId(chatId: Long): List<TgUser>
}

interface TgUserOrderRepository : JpaRepository<TgUserOrder, UUID> {
    fun findAllByUserIdOrderByOpenedAtDesc(userId: UUID): List<TgUserOrder>

    fun findByUserIdAndTrackingCode(userId: UUID, trackingCode: String): TgUserOrder?

    /** Subscribers of an order by its code, with their chats. */
    @EntityGraph(attributePaths = ["user"])
    fun findAllByTrackingCode(trackingCode: String): List<TgUserOrder>
}

interface TgStaffPostRepository : JpaRepository<TgStaffPost, UUID> {
    fun findAllByRequestId(requestId: UUID): List<TgStaffPost>
}

interface TgStaffLinkRepository : JpaRepository<TgStaffLink, UUID> {
    fun findByAccountId(accountId: UUID): TgStaffLink?

    fun findByTelegramUserId(telegramUserId: Long): TgStaffLink?

    fun findAllByChatId(chatId: Long): List<TgStaffLink>

    fun findAllByOrderByLinkedAtAsc(): List<TgStaffLink>
}

interface TgStaffLinkCodeRepository : JpaRepository<TgStaffLinkCode, UUID> {
    fun findByAccountId(accountId: UUID): TgStaffLinkCode?

    fun findByCodeHash(codeHash: String): TgStaffLinkCode?
}
