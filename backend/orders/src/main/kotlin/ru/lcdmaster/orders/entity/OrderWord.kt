package ru.lcdmaster.orders.entity

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Id
import jakarta.persistence.Table

/** Word for order numbers; the list is filled by a migration. */
@Entity
@Table(name = "order_word")
class OrderWord(
    @Id @Column(nullable = false) var word: String,
)
