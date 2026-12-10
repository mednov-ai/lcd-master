package ru.lcdmaster.catalog.entity

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.GeneratedValue
import jakarta.persistence.Id
import jakarta.persistence.Table
import jakarta.persistence.Version
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.annotations.UuidGenerator
import org.hibernate.type.SqlTypes
import java.util.UUID

/**
 * A Latin word of the catalog names ("galaxy") with its Russian spellings for the search (specs/catalog-admin).
 * [edited] spellings were set by the administrator: the application never rewrites them.
 */
@Entity
@Table(name = "search_word")
class SearchWord(
    @Column(nullable = false) var word: String,
    @JdbcTypeCode(SqlTypes.ARRAY) @Column(nullable = false, columnDefinition = "text[]") var spellings: List<String>,
    @Column(nullable = false) var edited: Boolean = false,
) {
    @Id @GeneratedValue @UuidGenerator(style = UuidGenerator.Style.VERSION_7) var id: UUID? = null
    @Version var version: Long = 0
}
