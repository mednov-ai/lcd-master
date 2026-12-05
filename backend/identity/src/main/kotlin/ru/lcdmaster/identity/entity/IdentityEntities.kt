package ru.lcdmaster.identity.entity

import jakarta.persistence.CollectionTable
import jakarta.persistence.Column
import jakarta.persistence.ElementCollection
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.GeneratedValue
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.Table
import jakarta.persistence.Version
import java.time.Instant
import ru.lcdmaster.common.entity.StaffRole
import org.hibernate.annotations.UuidGenerator
import java.util.UUID

@Entity
@Table(name = "account")
class Account(
    @Column(nullable = false) var username: String,
    @Column(name = "password_hash", nullable = false) var passwordHash: String,
    @Column(name = "created_at", nullable = false) var createdAt: Instant,
    @Column(name = "password_changed_at", nullable = false) var passwordChangedAt: Instant,
    @Column(name = "full_name", nullable = false) var fullName: String = username,
    @Column(nullable = false) var enabled: Boolean = true,
    /** Set by an administrator: the employee must change the password before anything else. */
    @Column(name = "must_change_password", nullable = false) var mustChangePassword: Boolean = false,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null
    @Version var version: Long = 0

    /** Roles are few and needed on every sign-in, so they load together with the account. */
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "account_role", joinColumns = [JoinColumn(name = "account_id")])
    @Enumerated(EnumType.STRING)
    @Column(name = "role", nullable = false)
    var roles: MutableSet<StaffRole> = mutableSetOf()
}

/** WebAuthn user entity (id is base64url). */
@Entity
@Table(name = "webauthn_user_entity")
class WebAuthnUserRow(
    @Id var id: String,
    @Column(nullable = false) var name: String,
    @Column(name = "display_name", nullable = false) var displayName: String,
)

@Entity
@Table(name = "webauthn_credential")
class WebAuthnCredentialRow(
    @Id @Column(name = "credential_id") var credentialId: String,
    @Column(name = "user_entity_user_id", nullable = false) var userEntityUserId: String,
    @Column(name = "credential_type", nullable = false) var credentialType: String,
    @Column(name = "public_key", nullable = false) var publicKey: ByteArray,
    @Column(name = "signature_count", nullable = false) var signatureCount: Long,
    @Column(name = "uv_initialized", nullable = false) var uvInitialized: Boolean,
    @Column(name = "backup_eligible", nullable = false) var backupEligible: Boolean,
    @Column(name = "backup_state", nullable = false) var backupState: Boolean,
    @Column(name = "transports") var transports: String?,
    @Column(name = "attestation_object") var attestationObject: ByteArray?,
    @Column(name = "attestation_client_data_json") var attestationClientDataJson: ByteArray?,
    @Column(nullable = false) var label: String,
    @Column(nullable = false) var created: Instant,
    @Column(name = "last_used", nullable = false) var lastUsed: Instant,
)

@Entity
@Table(name = "auth_attempt")
class AuthAttempt(
    @Column(name = "attempt_key", nullable = false) var key: String,
    @Column(name = "attempted_at", nullable = false) var attemptedAt: Instant,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null
}
