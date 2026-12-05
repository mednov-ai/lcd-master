package ru.lcdmaster.identity.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import org.springframework.security.web.webauthn.api.AuthenticatorAssertionResponse
import org.springframework.security.web.webauthn.api.AuthenticatorAttestationResponse
import org.springframework.security.web.webauthn.api.PublicKeyCredential

enum class AuthStage { ANONYMOUS, PASSKEY_REQUIRED, FULL }

data class AuthState(val stage: AuthStage, val username: String? = null, val passkeys: Int = 0)

data class PasswordLogin(
    @field:NotBlank(message = "validation.required") @field:Size(max = 60, message = "validation.too-long") val username: String,
    @field:NotBlank(message = "validation.required") @field:Size(max = 128, message = "validation.too-long") val password: String,
)

data class PasskeyLogin(val credential: PublicKeyCredential<AuthenticatorAssertionResponse>)

data class PasskeyRegistration(
    val credential: PublicKeyCredential<AuthenticatorAttestationResponse>,
    @field:NotBlank(message = "validation.required") @field:Size(max = 80, message = "validation.too-long") val label: String,
)

data class PasskeyView(val id: String, val label: String, val created: String, val lastUsed: String)

data class PasskeyLabel(
    @field:NotBlank(message = "validation.required") @field:Size(max = 80, message = "validation.too-long") val label: String,
)

data class PasskeyDelete(val password: String? = null)

data class PasswordChange(
    @field:NotBlank(message = "validation.required") val current: String,
    @field:NotBlank(message = "validation.required") @field:Size(min = 8, max = 128, message = "validation.password.length") val next: String,
)

data class CsrfView(val headerName: String, val token: String)
