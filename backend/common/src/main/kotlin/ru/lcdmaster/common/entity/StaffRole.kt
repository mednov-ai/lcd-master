package ru.lcdmaster.common.entity

/** Staff roles; one employee may have several (specs/staff-roles). Spring authority is "ROLE_" + name. */
enum class StaffRole { ADMIN, MASTER, SELLER }
