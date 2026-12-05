package ru.lcdmaster.config

import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication
import org.springframework.beans.factory.ObjectProvider
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.http.HttpMethod
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.security.web.SecurityFilterChain
import org.springframework.security.web.access.intercept.AuthorizationFilter
import org.springframework.security.web.context.HttpSessionSecurityContextRepository
import org.springframework.security.web.csrf.CookieCsrfTokenRepository
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler
import org.springframework.security.core.context.SecurityContextHolder
import ru.lcdmaster.common.controller.deniedCode
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.dto.ApiError
import ru.lcdmaster.telegram.service.InitDataVerifier
import ru.lcdmaster.telegram.service.TelegramAuthFilter
import tools.jackson.databind.json.JsonMapper
import ru.lcdmaster.common.Metadata

/** Web only: the console admin bootstrap starts the context without a web server. */
@Configuration
@ConditionalOnWebApplication
@EnableMethodSecurity
class SecurityConfiguration {
    @Bean
    fun securityFilterChain(
        http: HttpSecurity,
        json: JsonMapper,
        messages: Messages,
        telegram: ObjectProvider<InitDataVerifier>,
    ): SecurityFilterChain {
        fun write(res: jakarta.servlet.http.HttpServletResponse, status: HttpStatus, code: String) {
            val error = ApiError(code, messages.get(code))
            res.status = status.value()
            res.contentType = MediaType.APPLICATION_JSON_VALUE
            res.characterEncoding = "UTF-8"
            json.writeValue(res.outputStream, error)
        }
        // Token in a cookie (path = context path, LCD_CONTEXT_PATH) and in the X-XSRF-TOKEN header.
        // Public repair requests need no session.
        val csrfTokens = CookieCsrfTokenRepository.withHttpOnlyFalse()
        http.securityContext { it.securityContextRepository(HttpSessionSecurityContextRepository()) }
        http.csrf {
            it.csrfTokenRepository(csrfTokens)
            it.csrfTokenRequestHandler(CsrfTokenRequestAttributeHandler())
            // The webhook proves itself with a secret header, the mini app with signed launch data: no cookies.
            it.ignoringRequestMatchers("/api/v1/requests", "/api/v1/telegram/webhook", "/api/v1/tg/**")
        }
        // Without a bot token there is no verifier: every /api/v1/tg/** call stays unauthenticated.
        val verifier = telegram.ifAvailable
        if (verifier != null) http.addFilterBefore(TelegramAuthFilter(verifier), AuthorizationFilter::class.java)
        http.formLogin { it.disable() }
        http.httpBasic { it.disable() }
        http.logout { it.disable() }
        http.requestCache { it.disable() }
        http.authorizeHttpRequests {
            it.requestMatchers(HttpMethod.GET, "/api/v1/catalog", "/api/v1/models/*/prices", "/api/v1/reviews", "/api/v1/site-config").permitAll()
            it.requestMatchers(HttpMethod.POST, "/api/v1/requests").permitAll()
            it.requestMatchers(HttpMethod.GET, "/api/v1/track/*").permitAll()
            it.requestMatchers(HttpMethod.POST, "/api/v1/telegram/webhook").permitAll()
            it.requestMatchers("/api/v1/tg/**").hasRole(Metadata.Access.TG_CLIENT_ROLE)
            it.requestMatchers("/api/v1/auth/**").permitAll()
            // Roles per action are checked by @PreAuthorize on each controller (specs/staff-roles).
            it.requestMatchers("/api/v1/admin/security/password").authenticated()
            it.requestMatchers("/api/v1/admin/**").hasAnyRole(*STAFF_ROLES)
            it.requestMatchers("/actuator/health", "/error").permitAll()
            it.requestMatchers("/api/v3/**", "/swagger-ui/**", "/swagger-ui.html").permitAll()
            it.anyRequest().denyAll()
        }
        http.exceptionHandling {
            it.authenticationEntryPoint { _, res, _ ->
                write(res, HttpStatus.UNAUTHORIZED, Metadata.Errors.AUTH_REQUIRED)
            }
            it.accessDeniedHandler { _, res, _ ->
                write(res, HttpStatus.FORBIDDEN, deniedCode(SecurityContextHolder.getContext().authentication))
            }
        }
        return http.build()
    }
}

private val STAFF_ROLES: Array<String> = StaffRole.entries.map { it.name }.toTypedArray()
