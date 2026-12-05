package ru.lcdmaster.identity.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import org.springframework.security.web.webauthn.api.AuthenticatorAssertionResponse
import org.springframework.security.web.webauthn.api.AuthenticatorAttestationResponse
import org.springframework.security.web.webauthn.api.PublicKeyCredential
import ru.lcdmaster.identity.Metadata
import ru.lcdmaster.common.Metadata as CommonMetadata

enum class AuthStage { ANONYMOUS, PASSKEY_REQUIRED, FULL }

data class AuthState(val stage: AuthStage, val username: String? = null, val passkeys: Int = 0)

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

data class PasskeyRegistration(
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val credential: PublicKeyCredential<AuthenticatorAttestationResponse>?,
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = Metadata.Account.PASSKEY_LABEL_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val label: String,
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
