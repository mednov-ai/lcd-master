package ru.lcdmaster.orders.controller

import org.springframework.http.CacheControl
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import ru.lcdmaster.common.contract.TelegramClient
import ru.lcdmaster.orders.dto.ClientOrderRow
import ru.lcdmaster.orders.dto.TrackView
import ru.lcdmaster.orders.service.ClientOrderService
import ru.lcdmaster.common.Metadata as CommonMetadata

/** "My orders" of the Telegram mini app; the user is proved by signed launch data. */
@RestController
@RequestMapping("/api/v1/tg/orders")
class ClientOrderController(private val orders: ClientOrderService) {
    @GetMapping
    @PreAuthorize(CommonMetadata.Access.TG_CLIENT)
    fun list(@AuthenticationPrincipal client: TelegramClient): ResponseEntity<List<ClientOrderRow>> =
        ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(orders.list(client.userId))

    @GetMapping("/{code}")
    @PreAuthorize(CommonMetadata.Access.TG_CLIENT)
    fun open(@AuthenticationPrincipal client: TelegramClient, @PathVariable code: String): ResponseEntity<TrackView> =
        ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(orders.open(client.userId, code))
}
