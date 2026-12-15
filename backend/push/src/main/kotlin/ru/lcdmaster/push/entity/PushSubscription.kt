package ru.lcdmaster.push.entity

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.GeneratedValue
import jakarta.persistence.Id
import jakarta.persistence.Table
import java.time.Instant
import java.util.UUID
import org.hibernate.annotations.UuidGenerator

/**
 * A browser of an employee that receives notifications (specs/staff-web-push). The endpoint is the
 * push service address of this browser: it is never logged nor given out by the API.
 */
@Entity
@Table(name = "push_subscription")
class PushSubscription(
    @Column(name = "account_id", nullable = false) var accountId: UUID,
    @Column(name = "endpoint", nullable = false, unique = true) var endpoint: String,
    @Column(name = "p256dh", nullable = false) var p256dh: String,
    @Column(name = "auth", nullable = false) var auth: String,
    @Column(name = "device_name", nullable = false) var deviceName: String,
    @Column(name = "created_at", nullable = false) var createdAt: Instant,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null

    @Column(name = "last_sent_at") var lastSentAt: Instant? = null
}
