package ru.lcdmaster.common.util

import java.time.Clock
import java.time.Duration
import java.util.ArrayDeque
import java.util.concurrent.ConcurrentHashMap

/**
 * In-memory rate limit: at most [limit] events per [window] for a key.
 * Valid while the backend runs as a single instance (see design.md).
 */
class SlidingWindowLimiter(
    private val limit: Int,
    private val window: Duration,
    private val clock: Clock = Clock.systemUTC(),
) {
    private val events = ConcurrentHashMap<String, ArrayDeque<Long>>()

    /** Registers an event and returns true while the limit is not exceeded. */
    fun tryAcquire(key: String): Boolean {
        val now = clock.millis()
        val border = now - window.toMillis()
        val queue = events.computeIfAbsent(key) { ArrayDeque() }
        synchronized(queue) {
            while (queue.isNotEmpty() && queue.peekFirst() <= border) queue.pollFirst()
            if (queue.size >= limit) return false
            queue.addLast(now)
        }
        if (events.size > MAX_KEYS) cleanup(border)
        return true
    }

    private fun cleanup(border: Long) {
        events.entries.removeIf { (_, q) -> synchronized(q) { q.isEmpty() || q.peekLast() <= border } }
    }

    private companion object {
        const val MAX_KEYS = 10_000
    }
}
