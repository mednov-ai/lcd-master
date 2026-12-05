package ru.lcdmaster.identity.service

import org.springframework.session.FindByIndexNameSessionRepository
import org.springframework.session.Session
import org.springframework.stereotype.Service

/** Ends server sessions of an employee: after a password change, a role change or disabling. */
@Service
class StaffSessions(private val sessions: FindByIndexNameSessionRepository<out Session>) {
    /** Deletes every session of [username] except [keepId] (the caller's own session, if any). */
    fun revoke(username: String, keepId: String? = null) {
        for (sessionId in sessions.findByPrincipalName(username).keys) {
            if (sessionId != keepId) sessions.deleteById(sessionId)
        }
    }
}
