package ru.lcdmaster.common.error

import org.springframework.http.HttpStatus

/**
 * Error shown to an API client. Carries only a message [code] with [args];
 * the text is resolved from messages.properties by the exception handler.
 * [fields] maps a form field to its own message code.
 */
open class ApiException(
    val status: HttpStatus,
    val code: String,
    val args: List<Any> = emptyList(),
    val fields: Map<String, String> = emptyMap(),
) : RuntimeException(code)

object Codes {
    const val NOT_FOUND = "error.not-found"
    const val STALE = "error.stale"
    const val BAD_REQUEST = "error.bad-request"
    const val VALIDATION = "error.validation"
    const val INTERNAL = "error.internal"
    const val AUTH_REQUIRED = "error.auth-required"
    const val ACCESS_DENIED = "error.access-denied"
}

fun notFound(code: String = Codes.NOT_FOUND, vararg args: Any): Nothing =
    throw ApiException(HttpStatus.NOT_FOUND, code, args.toList())

fun conflict(code: String, vararg args: Any): Nothing = throw ApiException(HttpStatus.CONFLICT, code, args.toList())

fun stale(): Nothing = conflict(Codes.STALE)

fun badRequest(code: String, vararg args: Any): Nothing = throw ApiException(HttpStatus.BAD_REQUEST, code, args.toList())

/** Error of one form field: the field gets [code], the whole response gets the same text. */
fun fieldError(field: String, code: String, vararg args: Any): Nothing =
    throw ApiException(HttpStatus.BAD_REQUEST, code, args.toList(), mapOf(field to code))

fun unauthorized(code: String = Codes.AUTH_REQUIRED): Nothing = throw ApiException(HttpStatus.UNAUTHORIZED, code)

fun forbidden(code: String): Nothing = throw ApiException(HttpStatus.FORBIDDEN, code)

fun tooManyRequests(code: String, vararg args: Any): Nothing =
    throw ApiException(HttpStatus.TOO_MANY_REQUESTS, code, args.toList())
