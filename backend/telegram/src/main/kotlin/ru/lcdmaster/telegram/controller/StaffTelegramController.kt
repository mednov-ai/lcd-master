package ru.lcdmaster.telegram.controller

import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.Authentication
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import ru.lcdmaster.common.contract.StaffDirectory
import ru.lcdmaster.common.error.notFound
import ru.lcdmaster.telegram.dto.StaffTelegramLinked
import ru.lcdmaster.telegram.service.StaffLinks
import ru.lcdmaster.common.Metadata as CommonMetadata

/** Linking the Telegram of an employee in the admin (specs/telegram-bot); works without the bot too. */
@RestController
@RequestMapping("/api/v1/admin/telegram")
class StaffTelegramController(private val links: StaffLinks, private val staff: StaffDirectory) {
    @GetMapping("/me")
    @PreAuthorize(CommonMetadata.Access.SELLER)
    fun me(a: Authentication) = links.status(account(a))

    @PostMapping("/me/link")
    @PreAuthorize(CommonMetadata.Access.SELLER)
    fun link(a: Authentication) = links.issue(account(a))

    @DeleteMapping("/me")
    @PreAuthorize(CommonMetadata.Access.SELLER)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun unlinkMe(a: Authentication) = links.unlink(account(a))

    @GetMapping("/staff")
    @PreAuthorize(CommonMetadata.Access.ADMIN)
    fun linked() = StaffTelegramLinked(links.linkedAccounts())

    @DeleteMapping("/staff/{accountId}")
    @PreAuthorize(CommonMetadata.Access.ADMIN)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun unlink(@PathVariable accountId: UUID) = links.unlink(accountId)

    private fun account(a: Authentication): UUID = staff.byUsername(a.name)?.id ?: notFound()
}
