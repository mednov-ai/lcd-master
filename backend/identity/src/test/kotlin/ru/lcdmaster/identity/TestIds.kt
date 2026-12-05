package ru.lcdmaster.identity

import java.util.UUID

/** Stable UUID for tests: uid(7) is the same value in every run. */
fun uid(n: Int): UUID = UUID(0L, n.toLong())
