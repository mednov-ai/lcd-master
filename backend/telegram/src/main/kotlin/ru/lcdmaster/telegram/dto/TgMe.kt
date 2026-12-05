package ru.lcdmaster.telegram.dto

/** The mini-app user as the app sees himself: the confirmed phone, if any. */
data class TgMe(val phone: String?)
