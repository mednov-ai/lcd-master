package ru.lcdmaster.config

import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.http.HttpMethod
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.security.web.SecurityFilterChain
import org.springframework.security.web.context.HttpSessionSecurityContextRepository
import org.springframework.security.web.csrf.CookieCsrfTokenRepository
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.dto.ApiError
import tools.jackson.databind.json.JsonMapper
import ru.lcdmaster.common.Metadata

@Configuration
class SecurityConfiguration {
    @Bean
    fun securityFilterChain(http: HttpSecurity, json: JsonMapper, messages: Messages): SecurityFilterChain {
        fun write(res: jakarta.servlet.http.HttpServletResponse, status: HttpStatus, code: String) {
            val error = ApiError(code, messages.get(code))
            res.status = status.value()
            res.contentType = MediaType.APPLICATION_JSON_VALUE
            res.characterEncoding = "UTF-8"
            json.writeValue(res.outputStream, error)
        }
        // Token in a cookie (path /lcd) and in the X-XSRF-TOKEN header. Public repair requests need no session.
        val csrfTokens = CookieCsrfTokenRepository.withHttpOnlyFalse()
        csrfTokens.setCookiePath("/lcd")
        http.securityContext { it.securityContextRepository(HttpSessionSecurityContextRepository()) }
        http.csrf {
            it.csrfTokenRepository(csrfTokens)
            it.csrfTokenRequestHandler(CsrfTokenRequestAttributeHandler())
            it.ignoringRequestMatchers("/api/v1/requests")
        }
        http.formLogin { it.disable() }
        http.httpBasic { it.disable() }
        http.logout { it.disable() }
        http.requestCache { it.disable() }
        http.authorizeHttpRequests {
            it.requestMatchers(HttpMethod.GET, "/api/v1/catalog", "/api/v1/models/*/prices", "/api/v1/reviews", "/api/v1/site-config").permitAll()
            it.requestMatchers(HttpMethod.POST, "/api/v1/requests").permitAll()
            it.requestMatchers("/api/v1/auth/**").permitAll()
            it.requestMatchers("/api/v1/admin/**").hasRole("ADMIN")
            it.requestMatchers("/actuator/health", "/error").permitAll()
            it.requestMatchers("/api/v3/**", "/swagger-ui/**", "/swagger-ui.html").permitAll()
            it.anyRequest().denyAll()
        }
        http.exceptionHandling {
            it.authenticationEntryPoint { _, res, _ ->
                write(res, HttpStatus.UNAUTHORIZED, Metadata.Errors.AUTH_REQUIRED)
            }
            it.accessDeniedHandler { _, res, _ ->
                write(res, HttpStatus.FORBIDDEN, Metadata.Errors.ACCESS_DENIED)
            }
        }
        return http.build()
    }
}
