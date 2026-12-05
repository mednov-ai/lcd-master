package ru.lcdmaster.common

import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.time.ZoneOffset
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import ru.lcdmaster.common.util.SlidingWindowLimiter
import ru.lcdmaster.common.util.slugify

class CommonTest {
    private class MutableClock(var now: Instant) : Clock() {
        override fun getZone() = ZoneOffset.UTC
        override fun withZone(zone: java.time.ZoneId?) = this
        override fun instant() = now
    }

    @Test
    fun `limiter allows limit events per window`() {
        val clock = MutableClock(Instant.parse("2026-12-04T10:00:00Z"))
        val limiter = SlidingWindowLimiter(5, Duration.ofMinutes(10), clock)
        repeat(5) { assertTrue(limiter.tryAcquire("ip")) }
        assertFalse(limiter.tryAcquire("ip"))
        assertTrue(limiter.tryAcquire("other"))
        clock.now = clock.now.plus(Duration.ofMinutes(10)).plusSeconds(1)
        assertTrue(limiter.tryAcquire("ip"))
    }

    @Test
    fun `slug is latin and dashed`() {
        assertEquals("galaxy-a55-5g", slugify("Galaxy A55 5G"))
        assertEquals("iphone-15-pro-max", slugify("iPhone 15 Pro Max"))
        assertEquals("nova-11-plus", slugify("nova 11+"))
    }
}
