package ru.lcdmaster.telegram.service

import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.security.web.authentication.preauth.PreAuthenticatedAuthenticationToken
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher
import org.springframework.web.filter.OncePerRequestFilter
import ru.lcdmaster.common.contract.TelegramClient
import ru.lcdmaster.telegram.Metadata
import ru.lcdmaster.common.Metadata as CommonMetadata

/**
 * Signs in a mini-app request by its launch data for this request only: no session, no cookie.
 * Not a Spring bean on purpose, so the servlet container does not register it a second time.
 */
class TelegramAuthFilter(private val verifier: InitDataVerifier) : OncePerRequestFilter() {
    private val paths = PathPatternRequestMatcher.withDefaults().matcher(Metadata.InitData.PATHS)

    override fun shouldNotFilter(request: HttpServletRequest): Boolean = !paths.matches(request)

    override fun doFilterInternal(request: HttpServletRequest, response: HttpServletResponse, chain: FilterChain) {
        val raw = request.getHeader(Metadata.InitData.HEADER)
        val userId = if (raw.isNullOrBlank()) null else verifier.userId(raw)
        if (userId != null) {
            val role = SimpleGrantedAuthority(CommonMetadata.Access.ROLE_PREFIX + CommonMetadata.Access.TG_CLIENT_ROLE)
            val auth = PreAuthenticatedAuthenticationToken(TelegramClient(userId), null, listOf(role))
            val context = SecurityContextHolder.createEmptyContext()
            context.authentication = auth
            SecurityContextHolder.setContext(context)
        }
        chain.doFilter(request, response)
    }
}
