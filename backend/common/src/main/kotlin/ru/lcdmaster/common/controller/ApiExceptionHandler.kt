package ru.lcdmaster.common.controller

import org.slf4j.LoggerFactory
import org.springframework.dao.DataAccessException
import org.springframework.dao.DataIntegrityViolationException
import org.springframework.dao.OptimisticLockingFailureException
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.http.converter.HttpMessageNotReadableException
import org.springframework.security.access.AccessDeniedException
import org.springframework.security.core.Authentication
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.web.bind.MethodArgumentNotValidException
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException
import org.springframework.web.multipart.MaxUploadSizeExceededException
import org.springframework.web.servlet.resource.NoResourceFoundException
import ru.lcdmaster.common.error.ApiException
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.dto.ApiError
import ru.lcdmaster.common.Metadata

@RestControllerAdvice
class ApiExceptionHandler(private val messages: Messages) {
    private val log = LoggerFactory.getLogger(javaClass)

    private fun body(code: String, args: List<Any> = emptyList(), fields: Map<String, String> = emptyMap()) =
        ApiError(code, messages.get(code, *args.toTypedArray()), fields.mapValues { (_, c) -> if (c == code) messages.get(c, *args.toTypedArray()) else messages.get(c) })

    @ExceptionHandler(ApiException::class)
    fun api(e: ApiException): ResponseEntity<ApiError> = ResponseEntity.status(e.status).body(body(e.code, e.args, e.fields))

    /** Bean Validation annotations hold message codes in their message attribute. */
    @ExceptionHandler(MethodArgumentNotValidException::class)
    fun validation(e: MethodArgumentNotValidException): ResponseEntity<ApiError> {
        val fields = e.bindingResult.fieldErrors.associate { error ->
            error.field to (error.defaultMessage ?: Metadata.Errors.VALIDATION)
        }
        return ResponseEntity.badRequest().body(body(Metadata.Errors.VALIDATION, fields = fields))
    }

    @ExceptionHandler(HttpMessageNotReadableException::class, MethodArgumentTypeMismatchException::class)
    fun unreadable(e: Exception): ResponseEntity<ApiError> = ResponseEntity.badRequest().body(body(Metadata.Errors.BAD_REQUEST))

    @ExceptionHandler(MaxUploadSizeExceededException::class)
    fun tooBig(e: MaxUploadSizeExceededException): ResponseEntity<ApiError> =
        ResponseEntity.badRequest().body(body(Metadata.Errors.UPLOAD_TOO_BIG))

    @ExceptionHandler(OptimisticLockingFailureException::class)
    fun stale(e: OptimisticLockingFailureException): ResponseEntity<ApiError> =
        ResponseEntity.status(HttpStatus.CONFLICT).body(body(Metadata.Errors.STALE))

    /** @PreAuthorize refused the call: no role for it, or the temporary password is not changed yet. */
    @ExceptionHandler(AccessDeniedException::class)
    fun denied(e: AccessDeniedException): ResponseEntity<ApiError> {
        val code = deniedCode(SecurityContextHolder.getContext().authentication)
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(body(code))
    }

    @ExceptionHandler(NoResourceFoundException::class)
    fun noResource(e: NoResourceFoundException): ResponseEntity<ApiError> =
        ResponseEntity.status(HttpStatus.NOT_FOUND).body(body(Metadata.Errors.NOT_FOUND))

    /**
     * Database errors quote the values that broke a constraint (a phone, a name), so only the exception classes
     * are logged. A broken unique key is a concurrent edit: the client is asked to repeat.
     */
    @ExceptionHandler(DataAccessException::class)
    fun database(e: DataAccessException): ResponseEntity<ApiError> {
        log.error("Database error: {}", causes(e))
        if (e is DataIntegrityViolationException) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(body(Metadata.Errors.STALE))
        }
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(body(Metadata.Errors.INTERNAL))
    }

    private fun causes(e: Throwable): String {
        val names = mutableListOf<String>()
        var current: Throwable? = e
        while (current != null && names.size < Metadata.Logging.MAX_CAUSES) {
            names.add(current.javaClass.name)
            current = current.cause
        }
        return names.joinToString(" <- ")
    }

    @ExceptionHandler(Exception::class)
    fun unexpected(e: Exception): ResponseEntity<ApiError> {
        // Request bodies are never logged: repair requests contain personal data.
        log.error("Unexpected error: {}", e.javaClass.name, e)
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(body(Metadata.Errors.INTERNAL))
    }
}

/** Access-denied code: a session with a temporary password is told to change it. */
fun deniedCode(auth: Authentication?): String {
    if (auth == null) return Metadata.Errors.ACCESS_DENIED
    for (authority in auth.authorities) {
        if (authority.authority == Metadata.Access.PASSWORD_CHANGE_REQUIRED) {
            return Metadata.Errors.PASSWORD_CHANGE_REQUIRED
        }
    }
    return Metadata.Errors.ACCESS_DENIED
}
