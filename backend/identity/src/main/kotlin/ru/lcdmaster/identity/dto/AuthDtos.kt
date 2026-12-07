package ru.lcdmaster.identity.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotEmpty
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Size
import org.springframework.security.web.webauthn.api.AuthenticatorAssertionResponse
import org.springframework.security.web.webauthn.api.AuthenticatorAttestationResponse
import org.springframework.security.web.webauthn.api.PublicKeyCredential
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.identity.Metadata
import ru.lcdmaster.common.Metadata as CommonMetadata
import java.util.UUID

enum class AuthStage { ANONYMOUS, PASSKEY_REQUIRED, FULL }

data class AuthState(
    val stage: AuthStage,
    /** Employee id: the admin filters "my orders" by it. */
    val id: UUID? = null,
    val username: String? = null,
    val passkeys: Int = 0,
    val name: String? = null,
    val roles: List<StaffRole> = emptyList(),
    /** Signed in with a temporary password: only the password change is open. */
    val mustChangePassword: Boolean = false,
)

data class PasswordLogin(
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = Metadata.Account.USERNAME_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val username: String,
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = Metadata.Account.PASSWORD_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val password: String,
)

data class PasskeyLogin(
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val credential: PublicKeyCredential<AuthenticatorAssertionResponse>?,
)

/** [label] may be left out: the server names the key by its provider or by device and browser, and the date. */
data class PasskeyRegistration(
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val credential: PublicKeyCredential<AuthenticatorAttestationResponse>?,
    @field:Size(max = Metadata.Account.PASSKEY_LABEL_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val label: String? = null,
)

data class PasskeyView(val id: String, val label: String, val created: String, val lastUsed: String)

data class PasskeyLabel(
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = Metadata.Account.PASSKEY_LABEL_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val label: String,
)

data class PasskeyDelete(val password: String? = null)

data class PasswordChange(
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED) val current: String,
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(
        min = Metadata.Account.PASSWORD_MIN,
        max = Metadata.Account.PASSWORD_MAX,
        message = Metadata.Validation.PASSWORD_LENGTH,
    )
    val next: String,
)

data class CsrfView(val headerName: String, val token: String)

// --- Staff management (administrators only) ---

data class StaffView(
    val id: UUID,
    val username: String,
    val name: String,
    val roles: List<StaffRole>,
    val enabled: Boolean,
    val mustChangePassword: Boolean,
    val version: Long,
)

data class StaffCreate(
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Pattern(regexp = Metadata.Account.USERNAME_PATTERN, message = Metadata.Validation.USERNAME_FORMAT)
    val username: String,
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = Metadata.Account.NAME_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val name: String,
    @field:NotEmpty(message = Metadata.Validation.ROLES_REQUIRED)
    val roles: Set<StaffRole>?,
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(
        min = Metadata.Account.PASSWORD_MIN,
        max = Metadata.Account.PASSWORD_MAX,
        message = Metadata.Validation.PASSWORD_LENGTH,
    )
    val temporaryPassword: String,
)

data class StaffUpdate(
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = Metadata.Account.NAME_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val name: String,
    @field:NotEmpty(message = Metadata.Validation.ROLES_REQUIRED)
    val roles: Set<StaffRole>?,
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val enabled: Boolean?,
    val version: Long? = null,
)

data class StaffPasswordReset(
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(
        min = Metadata.Account.PASSWORD_MIN,
        max = Metadata.Account.PASSWORD_MAX,
        message = Metadata.Validation.PASSWORD_LENGTH,
    )
    val temporaryPassword: String,
)
