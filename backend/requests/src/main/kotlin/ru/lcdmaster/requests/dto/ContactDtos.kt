package ru.lcdmaster.requests.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.time.Instant
import java.util.UUID
import ru.lcdmaster.dto.ContactChannel
import ru.lcdmaster.requests.Metadata
import ru.lcdmaster.requests.entity.RequestSource
import ru.lcdmaster.requests.entity.RequestStatus
import ru.lcdmaster.common.Metadata as CommonMetadata

/** A press of a contact button. */
data class ContactForm(
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val channel: ContactChannel?,
)

/** The way the customer prefers; null clears it. */
data class ChannelForm(
    val channel: ContactChannel? = null,
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val version: Long?,
)

/** Where a request made by an employee came from. */
enum class ManualSource(val source: RequestSource) {
    CALL(RequestSource.CALL),
    MESSAGE(RequestSource.MESSAGE),
    WALK_IN(RequestSource.WALK_IN),
}

/** A request for a customer who called, wrote or came in (specs/repair-requests). */
data class ManualRequestForm(
    @field:NotNull(message = CommonMetadata.Validation.REQUIRED)
    val source: ManualSource?,
    @field:NotBlank(message = CommonMetadata.Validation.REQUIRED)
    @field:Size(max = Metadata.Limits.PHONE_MAX, message = Metadata.Errors.PHONE_INVALID)
    val phone: String,
    @field:Size(max = Metadata.Limits.NAME_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val name: String? = null,
    /** A model of the catalog. */
    val modelId: UUID? = null,
    /** A model that is not in the catalog, as the employee typed it. */
    @field:Size(max = Metadata.Limits.MODEL_NAME_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val modelName: String? = null,
    val contactChannel: ContactChannel? = null,
    @field:Size(max = Metadata.Limits.COMMENT_MAX, message = CommonMetadata.Validation.TOO_LONG)
    val comment: String? = null,
)

/** New requests nobody has taken: how many and since when the oldest waits; [now] is the server clock. */
/** Number of requests in each status, for the status pills; a status without requests has 0. */
data class RequestCounts(val byStatus: Map<RequestStatus, Long>)

data class WaitingView(val count: Long, val oldestCreatedAt: Instant?, val normMinutes: Long, val now: Instant)

/** Groups of "time to remind" about requests. */
enum class RequestReminderKind { NO_SHOW, SILENT, EXPENSIVE }

data class RequestReminderGroup(val kind: RequestReminderKind, val items: List<RequestView>)

enum class SpeedPeriod(val days: Long) {
    DAY(Metadata.Response.DAY_DAYS),
    WEEK(Metadata.Response.WEEK_DAYS),
    MONTH(Metadata.Response.MONTH_DAYS),
}

/** One employee in the report: requests he answered first and his usual (median) response time. */
data class StaffSpeed(val id: UUID?, val name: String, val requests: Int, val medianSeconds: Long?)

/** A request answered later than the norm. */
data class SlowRequest(
    val id: UUID,
    val modelName: String?,
    val createdAt: Instant,
    val waitedSeconds: Long,
    val byName: String?,
    val channel: ContactChannel?,
)

/**
 * The response speed over a period (specs/response-speed). Manual requests count for their employee
 * but not in the median and the share in the norm: they are answered at once.
 */
data class ResponseSpeedView(
    val period: SpeedPeriod,
    val from: Instant,
    val to: Instant,
    val normMinutes: Long,
    val total: Int,
    val answered: Int,
    val unanswered: Int,
    val medianSeconds: Long?,
    val inNormShare: Double?,
    val staff: List<StaffSpeed>,
    val slow: List<SlowRequest>,
)
