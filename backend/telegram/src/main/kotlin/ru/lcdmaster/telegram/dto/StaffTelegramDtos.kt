package ru.lcdmaster.telegram.dto

import java.time.Instant
import java.util.UUID

/** Telegram of the signed-in employee; [available] is false without the bot, then the admin hides the block. */
data class StaffTelegramStatus(val available: Boolean, val linked: Boolean, val linkedAt: Instant?)

/** One-time link to the bot that links the Telegram of whoever opens it to the account. */
data class StaffTelegramLink(val url: String, val expiresAt: Instant)

/** Accounts with a linked Telegram, for the mark on the staff page. */
data class StaffTelegramLinked(val accountIds: List<UUID>)
