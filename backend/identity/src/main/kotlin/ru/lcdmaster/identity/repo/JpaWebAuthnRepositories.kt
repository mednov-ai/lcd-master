package ru.lcdmaster.identity.repo

import org.springframework.security.web.webauthn.api.AuthenticatorTransport
import org.springframework.security.web.webauthn.api.Bytes
import org.springframework.security.web.webauthn.api.CredentialRecord
import org.springframework.security.web.webauthn.api.ImmutableCredentialRecord
import org.springframework.security.web.webauthn.api.ImmutablePublicKeyCose
import org.springframework.security.web.webauthn.api.ImmutablePublicKeyCredentialUserEntity
import org.springframework.security.web.webauthn.api.PublicKeyCredentialType
import org.springframework.security.web.webauthn.api.PublicKeyCredentialUserEntity
import org.springframework.security.web.webauthn.management.PublicKeyCredentialUserEntityRepository
import org.springframework.security.web.webauthn.management.UserCredentialRepository
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.identity.entity.WebAuthnCredentialRow
import ru.lcdmaster.identity.entity.WebAuthnUserRow
import ru.lcdmaster.identity.Metadata

/** JPA store of WebAuthn users (instead of the JDBC implementation of Spring Security). */
@Component
@Transactional
class JpaPublicKeyCredentialUserEntityRepository(private val rows: WebAuthnUserRowRepository) :
    PublicKeyCredentialUserEntityRepository {

    @Transactional(readOnly = true)
    override fun findById(id: Bytes): PublicKeyCredentialUserEntity? =
        rows.findById(id.toBase64UrlString()).orElse(null)?.toEntity()

    @Transactional(readOnly = true)
    override fun findByUsername(username: String): PublicKeyCredentialUserEntity? = rows.findByName(username)?.toEntity()

    override fun save(userEntity: PublicKeyCredentialUserEntity) {
        rows.save(WebAuthnUserRow(userEntity.id.toBase64UrlString(), userEntity.name, userEntity.displayName ?: userEntity.name))
    }

    override fun delete(id: Bytes) = rows.deleteById(id.toBase64UrlString())

    private fun WebAuthnUserRow.toEntity(): PublicKeyCredentialUserEntity =
        ImmutablePublicKeyCredentialUserEntity.builder().id(Bytes.fromBase64(id)).name(name).displayName(displayName).build()
}

/** JPA store of passkeys. */
@Component
@Transactional
class JpaUserCredentialRepository(private val rows: WebAuthnCredentialRowRepository) : UserCredentialRepository {

    override fun delete(credentialId: Bytes) = rows.deleteById(credentialId.toBase64UrlString())

    override fun save(record: CredentialRecord) {
        val id = record.credentialId.toBase64UrlString()
        val row = rows.findById(id).orElse(null)
        if (row == null) {
            rows.save(
                WebAuthnCredentialRow(
                    credentialId = id,
                    userEntityUserId = record.userEntityUserId.toBase64UrlString(),
                    credentialType = (record.credentialType ?: PublicKeyCredentialType.PUBLIC_KEY).value,
                    publicKey = record.publicKey.bytes,
                    signatureCount = record.signatureCount,
                    uvInitialized = record.isUvInitialized,
                    backupEligible = record.isBackupEligible,
                    backupState = record.isBackupState,
                    transports = record.transports.joinToString(",") { it.value }.ifEmpty { null },
                    attestationObject = record.attestationObject?.bytes,
                    attestationClientDataJson = record.attestationClientDataJSON?.bytes,
                    label = record.label.take(Metadata.Account.PASSKEY_LABEL_MAX),
                    created = record.created,
                    lastUsed = record.lastUsed,
                )
            )
        } else {
            row.signatureCount = record.signatureCount
            row.uvInitialized = record.isUvInitialized
            row.backupState = record.isBackupState
            row.label = record.label.take(Metadata.Account.PASSKEY_LABEL_MAX)
            row.lastUsed = record.lastUsed
        }
    }

    @Transactional(readOnly = true)
    override fun findByCredentialId(credentialId: Bytes): CredentialRecord? =
        rows.findById(credentialId.toBase64UrlString()).orElse(null)?.toRecord()

    @Transactional(readOnly = true)
    override fun findByUserId(userId: Bytes): List<CredentialRecord> =
        rows.findAllByUserEntityUserIdOrderByCreatedAsc(userId.toBase64UrlString()).map { it.toRecord() }

    private fun WebAuthnCredentialRow.toRecord(): CredentialRecord =
        ImmutableCredentialRecord.builder()
            .credentialType(PublicKeyCredentialType.valueOf(credentialType))
            .credentialId(Bytes.fromBase64(credentialId))
            .userEntityUserId(Bytes.fromBase64(userEntityUserId))
            .publicKey(ImmutablePublicKeyCose(publicKey))
            .signatureCount(signatureCount)
            .uvInitialized(uvInitialized)
            .backupEligible(backupEligible)
            .backupState(backupState)
            .transports(parseTransports(transports))
            .attestationObject(toBytes(attestationObject))
            .attestationClientDataJSON(toBytes(attestationClientDataJson))
            .label(label)
            .created(created)
            .lastUsed(lastUsed)
            .build()

    private fun parseTransports(value: String?): Set<AuthenticatorTransport> {
        val result = mutableSetOf<AuthenticatorTransport>()
        if (value == null) return result
        for (name in value.split(",")) {
            if (name.isNotBlank()) result.add(AuthenticatorTransport.valueOf(name))
        }
        return result
    }

    private fun toBytes(value: ByteArray?): Bytes? = if (value == null) null else Bytes(value)
}
