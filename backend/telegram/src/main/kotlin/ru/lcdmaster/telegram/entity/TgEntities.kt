package ru.lcdmaster.telegram.entity

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.GeneratedValue
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table
import jakarta.persistence.Version
import java.time.Instant
import java.util.UUID
import org.hibernate.annotations.UuidGenerator

/** A Telegram user of the bot; the phone is set only from a contact of his own. */
@Entity
@Table(name = "tg_user")
class TgUser(
    @Column(name = "telegram_user_id", nullable = false, unique = true) var telegramUserId: Long,
    @Column(name = "created_at", nullable = false) var createdAt: Instant,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null
    @Version var version: Long = 0

    /** Private chat with the bot, known after the first message. */
    @Column(name = "chat_id") var chatId: Long? = null

    @Column(name = "phone") var phone: String? = null

    @Column(name = "phone_verified_at") var phoneVerifiedAt: Instant? = null
}

/** An order the user opened by its tracking code (/start <code>); kept by the code, so a reissued code drops it. */
@Entity
@Table(name = "tg_user_order")
class TgUserOrder(
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "tg_user_id") var user: TgUser,
    @Column(name = "tracking_code", nullable = false) var trackingCode: String,
    @Column(name = "opened_at", nullable = false) var openedAt: Instant,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null
}

/** Telegram of an employee, linked to the admin account by a one-time code (specs/telegram-bot). */
@Entity
@Table(name = "tg_staff_link")
class TgStaffLink(
    @Column(name = "account_id", nullable = false, unique = true) var accountId: UUID,
    @Column(name = "telegram_user_id", nullable = false, unique = true) var telegramUserId: Long,
    @Column(name = "chat_id", nullable = false) var chatId: Long,
    @Column(name = "linked_at", nullable = false) var linkedAt: Instant,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null
}

/** The one-time code of a link in progress: only its SHA-256 is kept, a new code replaces the old one. */
@Entity
@Table(name = "tg_staff_link_code")
class TgStaffLinkCode(
    @Column(name = "account_id", nullable = false, unique = true) var accountId: UUID,
    @Column(name = "code_hash", nullable = false, unique = true) var codeHash: String,
    @Column(name = "expires_at", nullable = false) var expiresAt: Instant,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null
}

/** A repair request message in an employee's chat: edited when the request is taken or changes status. */
@Entity
@Table(name = "tg_staff_post")
class TgStaffPost(
    @Column(name = "request_id", nullable = false) var requestId: UUID,
    @Column(name = "account_id", nullable = false) var accountId: UUID,
    @Column(name = "chat_id", nullable = false) var chatId: Long,
    @Column(name = "message_id", nullable = false) var messageId: Long,
    @Column(name = "created_at", nullable = false) var createdAt: Instant,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null
}
