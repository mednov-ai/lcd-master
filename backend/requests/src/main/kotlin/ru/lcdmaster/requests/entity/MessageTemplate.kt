package ru.lcdmaster.requests.entity

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Id
import jakarta.persistence.Table
import jakarta.persistence.Version
import java.time.Instant
import java.util.UUID

/** Which message a template is for: a request, or an order that is ready, needs approval or waits for a part. */
enum class TemplateKind { REQUEST, ORDER_READY, ORDER_APPROVAL, ORDER_PART }

/**
 * A message to a customer with placeholders like {name} (specs/client-contact). The four rows come from
 * the migration; the administrator only edits their text, so the id is never generated here.
 */
@Entity
@Table(name = "message_template")
class MessageTemplate(
    @Id var id: UUID,
    @Enumerated(EnumType.STRING) @Column(nullable = false) var kind: TemplateKind,
    @Column(nullable = false) var body: String,
) {
    @Version var version: Long = 0

    @Column(name = "updated_at") var updatedAt: Instant? = null

    @Column(name = "updated_by_name") var updatedByName: String? = null
}
