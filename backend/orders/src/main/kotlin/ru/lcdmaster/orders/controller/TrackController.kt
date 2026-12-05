package ru.lcdmaster.orders.controller

import jakarta.servlet.http.HttpServletRequest
import org.springframework.http.CacheControl
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import ru.lcdmaster.orders.Metadata
import ru.lcdmaster.orders.dto.TrackView
import ru.lcdmaster.orders.service.TrackService

/** Public tracking of an order by the code from the receipt; never cached, never indexed. */
@RestController
@RequestMapping("/api/v1/track")
class TrackController(private val tracking: TrackService) {
    @GetMapping("/{code}")
    fun track(@PathVariable code: String, request: HttpServletRequest): ResponseEntity<TrackView> {
        val view = tracking.track(code, request.remoteAddr ?: UNKNOWN)
        return ResponseEntity.ok()
            .cacheControl(CacheControl.noStore())
            .header(Metadata.Tracking.NOINDEX_HEADER, Metadata.Tracking.NOINDEX)
            .body(view)
    }

    private companion object {
        const val UNKNOWN = "unknown"
    }
}
