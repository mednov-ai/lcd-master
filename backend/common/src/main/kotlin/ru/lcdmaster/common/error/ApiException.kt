package ru.lcdmaster.common.error

import org.springframework.http.HttpStatus
import ru.lcdmaster.common.Metadata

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

fun notFound(code: String = Metadata.Errors.NOT_FOUND, vararg args: Any): Nothing =
    throw ApiException(HttpStatus.NOT_FOUND, code, args.toList())

fun conflict(code: String, vararg args: Any): Nothing = throw ApiException(HttpStatus.CONFLICT, code, args.toList())

fun stale(): Nothing = conflict(Metadata.Errors.STALE)

fun badRequest(code: String, vararg args: Any): Nothing = throw ApiException(HttpStatus.BAD_REQUEST, code, args.toList())

/** Error of one form field: the field gets [code], the whole response gets the same text. */
fun fieldError(field: String, code: String, vararg args: Any): Nothing =
    throw ApiException(HttpStatus.BAD_REQUEST, code, args.toList(), mapOf(field to code))

fun unauthorized(code: String = Metadata.Errors.AUTH_REQUIRED): Nothing =
    throw ApiException(HttpStatus.UNAUTHORIZED, code)

fun forbidden(code: String, vararg args: Any): Nothing = throw ApiException(HttpStatus.FORBIDDEN, code, args.toList())

fun tooManyRequests(code: String, vararg args: Any): Nothing =
    throw ApiException(HttpStatus.TOO_MANY_REQUESTS, code, args.toList())
