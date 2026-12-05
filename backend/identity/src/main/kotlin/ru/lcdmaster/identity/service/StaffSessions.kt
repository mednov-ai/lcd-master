package ru.lcdmaster.identity.service

import org.springframework.beans.factory.ObjectProvider
import org.springframework.session.FindByIndexNameSessionRepository
import org.springframework.session.Session
import org.springframework.stereotype.Service

/**
 * Ends server sessions of an employee: after a password change, a role change or disabling.
 * The session store exists only in the web application; the console admin bootstrap runs without it.
 */
@Service
class StaffSessions(private val store: ObjectProvider<FindByIndexNameSessionRepository<out Session>>) {
    /** Deletes every session of [username] except [keepId] (the caller's own session, if any). */
    fun revoke(username: String, keepId: String? = null) {
        val sessions = store.ifAvailable ?: return
        for (sessionId in sessions.findByPrincipalName(username).keys) {
            if (sessionId != keepId) sessions.deleteById(sessionId)
        }
    }
}
