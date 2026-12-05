package ru.lcdmaster.common.util

import java.time.Clock
import java.time.Duration
import java.util.ArrayDeque
import java.util.concurrent.ConcurrentHashMap
import ru.lcdmaster.common.Metadata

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
        if (events.size > Metadata.RateLimit.MAX_KEYS) cleanup(border)
        return true
    }

    private fun cleanup(border: Long) {
        val iterator = events.values.iterator()
        while (iterator.hasNext()) {
            val queue = iterator.next()
            val expired = synchronized(queue) { queue.isEmpty() || queue.peekLast() <= border }
            if (expired) iterator.remove()
        }
    }
}
