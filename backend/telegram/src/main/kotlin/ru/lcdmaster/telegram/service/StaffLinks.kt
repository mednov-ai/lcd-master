package ru.lcdmaster.telegram.service

import java.security.MessageDigest
import java.security.SecureRandom
import java.time.Clock
import java.time.Duration
import java.util.Base64
import java.util.HexFormat
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.contract.StaffDirectory
import ru.lcdmaster.common.contract.StaffMember
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.common.error.conflict
import ru.lcdmaster.telegram.Metadata
import ru.lcdmaster.telegram.config.TelegramProperties
import ru.lcdmaster.telegram.dto.StaffTelegramLink
import ru.lcdmaster.telegram.dto.StaffTelegramStatus
import ru.lcdmaster.telegram.entity.TgStaffLink
import ru.lcdmaster.telegram.entity.TgStaffLinkCode
import ru.lcdmaster.telegram.repo.TgStaffLinkCodeRepository
import ru.lcdmaster.telegram.repo.TgStaffLinkRepository

/**
 * Telegram of employees linked to their admin accounts (specs/telegram-bot). Rights are never stored here:
 * every send and every press asks [StaffDirectory], so a disabled account or a removed role works at once.
 */
@Service
class StaffLinks(
    private val links: TgStaffLinkRepository,
    private val codes: TgStaffLinkCodeRepository,
    private val staff: StaffDirectory,
    private val properties: TelegramProperties,
    private val clock: Clock,
) {
    private val random = SecureRandom()

    fun available(): Boolean = properties.botToken.isNotBlank() && properties.botUsername.isNotBlank()

    @Transactional(readOnly = true)
    fun status(accountId: UUID): StaffTelegramStatus {
        val link = links.findByAccountId(accountId)
        return StaffTelegramStatus(available(), link != null, link?.linkedAt)
    }

    /** A new one-time link; the previous code of the account stops working. */
    @Transactional
    fun issue(accountId: UUID): StaffTelegramLink {
        if (!available()) conflict(Metadata.Errors.BOT_OFF)
        val bytes = ByteArray(Metadata.Link.CODE_BYTES)
        random.nextBytes(bytes)
        val code = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)
        val expiresAt = clock.instant().plus(Duration.ofMinutes(Metadata.Link.TTL_MINUTES))
        val old = codes.findByAccountId(accountId)
        if (old != null) {
            codes.delete(old)
            codes.flush()
        }
        codes.save(TgStaffLinkCode(accountId, hash(code), expiresAt))
        val url = Metadata.Link.BOT_URL + properties.botUsername.removePrefix("@") +
            Metadata.Link.START_PARAM + Metadata.Link.START_PREFIX + code
        return StaffTelegramLink(url, expiresAt)
    }

    /**
     * The code from /start: links the Telegram user to the account once and returns the employee, or null
     * for an unknown, used, replaced or expired code. One account has one Telegram and back.
     */
    @Transactional
    fun link(code: String, telegramUserId: Long, chatId: Long): StaffMember? {
        val accountId = redeem(code) ?: return null
        val member = staff.byId(accountId) ?: return null
        val ofAccount = links.findByAccountId(accountId)
        if (ofAccount != null) links.delete(ofAccount)
        val ofUser = links.findByTelegramUserId(telegramUserId)
        if (ofUser != null) links.delete(ofUser)
        links.flush()
        links.save(TgStaffLink(accountId, telegramUserId, chatId, clock.instant()))
        return member
    }

    /** The account of a known code; the code is used up either way, an expired one gives null. */
    private fun redeem(code: String): UUID? {
        val found = codes.findByCodeHash(hash(code)) ?: return null
        codes.delete(found)
        return if (found.expiresAt.isBefore(clock.instant())) null else found.accountId
    }

    @Transactional
    fun unlink(accountId: UUID) {
        val link = links.findByAccountId(accountId) ?: return
        links.delete(link)
    }

    @Transactional(readOnly = true)
    fun linkedAccounts(): List<UUID> = links.findAll().map { it.accountId }

    /** Links whose employee may get requests right now: enabled, a seller or an administrator. */
    @Transactional(readOnly = true)
    fun recipients(): List<StaffRecipient> {
        val result = mutableListOf<StaffRecipient>()
        for (link in links.findAllByOrderByLinkedAtAsc()) {
            val member = staff.byId(link.accountId) ?: continue
            if (mayTake(member)) result.add(StaffRecipient(link.accountId, link.chatId, member.name))
        }
        return result
    }

    /** The employee behind a Telegram user, only while he may take requests. */
    @Transactional(readOnly = true)
    fun employee(telegramUserId: Long): StaffMember? {
        val link = links.findByTelegramUserId(telegramUserId) ?: return null
        val member = staff.byId(link.accountId) ?: return null
        return if (mayTake(member)) member else null
    }

    /** The employee blocked the bot (403): the link is dropped, he can link again from the admin. */
    @Transactional
    fun forgetChat(chatId: Long) {
        links.deleteAll(links.findAllByChatId(chatId))
    }

}

/** Requests are for sellers and administrators. */
private fun mayTake(member: StaffMember) = StaffRole.SELLER in member.roles || StaffRole.ADMIN in member.roles

private fun hash(code: String): String {
    val digest = MessageDigest.getInstance(Metadata.Link.HASH).digest(code.toByteArray())
    return HexFormat.of().formatHex(digest)
}

/** Where a new request goes: the employee's chat and his account name. */
data class StaffRecipient(val accountId: UUID, val chatId: Long, val name: String)
