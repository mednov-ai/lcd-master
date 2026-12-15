package ru.lcdmaster.telegram

import io.mockk.every
import io.mockk.mockk
import java.time.Instant
import java.util.UUID
import ru.lcdmaster.common.service.Messages
import ru.lcdmaster.dto.OrderCard
import ru.lcdmaster.dto.RequestNotice
import ru.lcdmaster.dto.SnapshotItem
import ru.lcdmaster.telegram.service.BotResult

/** Messages that answer with the code and its arguments, like "telegram.sum[4500]", to check what was asked. */
fun fakeMessages(): Messages {
    val messages = mockk<Messages>()
    every { messages.get(any(), *anyVararg()) } answers {
        val code = firstArg<String>()
        val args = (it.invocation.args[1] as Array<*>).toList()
        if (args.isEmpty()) code else "$code$args"
    }
    return messages
}

fun sent(messageId: Long? = 1) = BotResult(true, 200, if (messageId == null) null else node(messageId))

private fun node(messageId: Long) =
    tools.jackson.databind.json.JsonMapper.builder().build().readTree("""{"message_id":$messageId}""")

const val CODE = "AbCdEfGhIjKlMnOpQrStUv"

fun card(status: String = "READY", sum: Int? = 4500, from: Boolean = true) =
    OrderCard(CODE, "Z-FOX-07", "Nokia 3310", status, "name-$status", sum, from, false)

fun requestNotice(status: String = "NEW") = RequestNotice(
    UUID.fromString("00000000-0000-0000-0000-000000000001"), status, Instant.parse("2026-12-11T09:05:00Z"),
    "+79161234567", "Ann", "Apple iPhone 13", "after a fall",
    listOf(
        SnapshotItem(UUID.fromString("00000000-0000-0000-0000-000000000002"), "Battery", 3990, true),
        SnapshotItem(UUID.fromString("00000000-0000-0000-0000-000000000003"), "Check", null),
    ),
)
