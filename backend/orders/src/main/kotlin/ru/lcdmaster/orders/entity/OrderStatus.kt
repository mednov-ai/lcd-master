package ru.lcdmaster.orders.entity

/** Repair status (specs/repair-orders, requirement on repair statuses). */
enum class OrderStatus {
    ACCEPTED,
    DIAGNOSTICS,
    AWAITING_APPROVAL,
    AWAITING_PART,
    IN_REPAIR,
    READY,
    ISSUED,
    REFUSED,
    ISSUED_UNREPAIRED;

    /** Statuses reachable from this one by a manual change. Issue goes through its own action. */
    fun next(): Set<OrderStatus> {
        if (this in WORK) return WORK - this + READY + REFUSED
        if (this == READY) return setOf(ISSUED, IN_REPAIR)
        if (this == REFUSED) return setOf(ISSUED_UNREPAIRED)
        return emptySet()
    }

    fun canMoveTo(target: OrderStatus): Boolean = target in next()

    val closed: Boolean get() = this == ISSUED || this == ISSUED_UNREPAIRED

    companion object {
        /** Statuses of the repair itself: any of them may follow any other. */
        val WORK: Set<OrderStatus> = setOf(ACCEPTED, DIAGNOSTICS, AWAITING_APPROVAL, AWAITING_PART, IN_REPAIR)

        /** Statuses a master may set (specs/staff-roles). */
        val MASTER_TARGETS: Set<OrderStatus> = setOf(DIAGNOSTICS, AWAITING_APPROVAL, AWAITING_PART, IN_REPAIR, READY)
    }
}

/** Kind of a record in the order history. */
enum class OrderEventType {
    CREATED,
    STATUS,
    MASTER,
    ITEMS,
    DIAGNOSIS,
    AGREED,
    ISSUED,
    COMMENT,
    CODE_REISSUED,
    CONTACT,
}
