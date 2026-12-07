package ru.lcdmaster.identity.service

import jakarta.servlet.http.HttpServletRequest
import org.springframework.http.HttpHeaders
import org.springframework.security.core.Authentication
import org.springframework.security.web.webauthn.api.AuthenticatorAttestationResponse
import org.springframework.security.web.webauthn.api.PublicKeyCredential
import org.springframework.security.web.webauthn.api.PublicKeyCredentialCreationOptions
import org.springframework.security.web.webauthn.management.ImmutablePublicKeyCredentialCreationOptionsRequest
import org.springframework.security.web.webauthn.management.ImmutableRelyingPartyRegistrationRequest
import org.springframework.security.web.webauthn.management.RelyingPartyPublicKey
import org.springframework.security.web.webauthn.management.WebAuthnRelyingPartyOperations
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import ru.lcdmaster.common.error.badRequest
import ru.lcdmaster.common.error.forbidden
import ru.lcdmaster.common.error.notFound
import ru.lcdmaster.identity.repo.WebAuthnCredentialRowRepository
import ru.lcdmaster.identity.repo.WebAuthnUserRowRepository
import ru.lcdmaster.identity.dto.PasskeyView
import ru.lcdmaster.identity.Metadata
import ru.lcdmaster.identity.Metadata.Session.CREATION_OPTIONS
import ru.lcdmaster.identity.entity.WebAuthnCredentialRow

@Service
class PasskeyService(
    private val users: WebAuthnUserRowRepository,
    private val credentials: WebAuthnCredentialRowRepository,
    private val relying: WebAuthnRelyingPartyOperations,
    private val names: PasskeyNames,
) {
    @Transactional(readOnly = true)
    fun count(username: String): Int {
        val user = users.findByName(username) ?: return 0
        return credentials.countByUserEntityUserId(user.id).toInt()
    }

    @Transactional(readOnly = true)
    fun list(username: String): List<PasskeyView> {
        val user = users.findByName(username) ?: return emptyList()
        return credentials.findAllByUserEntityUserIdOrderByCreatedAsc(user.id)
            .map { PasskeyView(it.credentialId, it.label, it.created.toString(), it.lastUsed.toString()) }
    }

    @Transactional
    fun registrationOptions(req: HttpServletRequest, auth: Authentication): PublicKeyCredentialCreationOptions {
        val options = relying.createPublicKeyCredentialCreationOptions(ImmutablePublicKeyCredentialCreationOptionsRequest(auth))
        req.getSession(true).setAttribute(CREATION_OPTIONS, options)
        return options
    }

    @Transactional
    fun register(
        req: HttpServletRequest,
        auth: Authentication,
        credential: PublicKeyCredential<AuthenticatorAttestationResponse>,
        label: String?,
    ) {
        val session = req.getSession(false)
        val options = session?.getAttribute(CREATION_OPTIONS) as? PublicKeyCredentialCreationOptions
            ?: badRequest(Metadata.Errors.PASSKEY_ADD_FAILED)
        session.removeAttribute(CREATION_OPTIONS)
        if (options.user.name != auth.name) badRequest(Metadata.Errors.PASSKEY_ADD_FAILED)
        val name = labelFor(auth.name, credential, label, req.getHeader(HttpHeaders.USER_AGENT))
        try {
            val key = RelyingPartyPublicKey(credential, name)
            relying.registerCredential(ImmutableRelyingPartyRegistrationRequest(options, key))
        } catch (_: RuntimeException) {
            badRequest(Metadata.Errors.PASSKEY_ADD_FAILED)
        }
    }

    /** The name typed by the employee, or one made by [PasskeyNames] that the employee does not have yet. */
    private fun labelFor(
        username: String,
        credential: PublicKeyCredential<AuthenticatorAttestationResponse>,
        label: String?,
        userAgent: String?,
    ): String {
        val typed = label?.trim().orEmpty()
        if (typed.isNotEmpty()) return typed
        val taken = list(username).map { it.label }
        val made = names.name(credential.response.attestationObject.bytes, userAgent, taken)
        return made.take(Metadata.Account.PASSKEY_LABEL_MAX)
    }

    @Transactional
    fun rename(username: String, id: String, label: String) {
        own(username, id).label = label.trim()
    }

    /** Deletes a passkey. The last one requires the password again ([passwordOk]). */
    @Transactional
    fun delete(username: String, id: String, passwordOk: () -> Boolean) {
        val row = own(username, id)
        if (credentials.countByUserEntityUserId(row.userEntityUserId) <= 1 && !passwordOk())
            forbidden(Metadata.Errors.PASSKEY_PASSWORD_REQUIRED)
        credentials.delete(row)
    }

    private fun own(username: String, id: String): WebAuthnCredentialRow {
        val row = credentials.findById(id).orElse(null) ?: notFound(Metadata.Errors.PASSKEY_NOT_FOUND)
        val user = users.findByName(username)
        if (user == null || user.id != row.userEntityUserId) notFound(Metadata.Errors.PASSKEY_NOT_FOUND)
        return row
    }
}
