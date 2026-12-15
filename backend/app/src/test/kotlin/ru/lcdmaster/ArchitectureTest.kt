package ru.lcdmaster

import java.nio.file.Files
import java.nio.file.Path
import java.util.Properties
import kotlin.io.path.extension
import kotlin.io.path.invariantSeparatorsPathString
import kotlin.io.path.readText
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

/** Code rules from AGENTS.md, checked on every build. */
class ArchitectureTest {
    private val backend: Path = Path.of(System.getProperty("user.dir")).parent
    private val project: Path = backend.parent

    private val modules = listOf(
        "app", "dto", "common", "catalog", "requests", "orders", "identity", "reviews", "telegram", "push",
    )

    private fun walk(dir: Path, extensions: Set<String>): List<Path> {
        if (!Files.exists(dir)) return emptyList()
        return Files.walk(dir).use { s ->
            s.filter { p ->
                val path = p.invariantSeparatorsPathString
                p.extension in extensions && "/build/" !in path && "/node_modules/" !in path && "/.gradle/" !in path
            }.toList()
        }
    }

    private val messageCode = Regex(""""((?:error|catalog|request|order|auth|validation|review|staff)\.[a-z0-9.-]+)"""")

    private fun sources(module: String) = walk(backend.resolve("$module/src/main/kotlin"), setOf("kt"))

    private fun violations(patterns: List<Regex>, files: List<Path>) =
        files.filter { f -> f.readText().let { text -> patterns.any { it.containsMatchIn(text) } } }

    @Test
    fun `no native sql in application code`() {
        val bad = violations(
            listOf(Regex("nativeQuery\\s*=\\s*true"), Regex("createNativeQuery"), Regex("JdbcTemplate"), Regex("@NativeQuery")),
            modules.flatMap { sources(it) },
        )
        assertTrue(bad.isEmpty(), "Native SQL is not allowed (AGENTS.md): $bad")
    }

    @Test
    fun `keys are uuid, not integers`() {
        val bad = violations(
            listOf(Regex("""@Id[^\n]*var \w+: (Long|Int)\b"""), Regex("""GenerationType\.(IDENTITY|SEQUENCE)""")),
            modules.flatMap { sources(it) },
        )
        assertTrue(bad.isEmpty(), "Entity keys must be UUID (AGENTS.md): $bad")
    }

    @Test
    fun `new migrations have no integer keys`() {
        val changes = backend.resolve("app/src/main/resources/db/changelog/changes")
        val newer = mutableListOf<Path>()
        for (file in walk(changes, setOf("yaml"))) {
            val number = file.fileName.toString().take(3).toIntOrNull() ?: 0
            if (number > LAST_INTEGER_KEYS) newer.add(file)
        }
        val bad = violations(listOf(Regex("autoIncrement"), Regex("createSequence")), newer)
        assertTrue(bad.isEmpty(), "Keys of new tables are UUID (AGENTS.md): $bad")
    }

    @Test
    fun `domain modules do not import each other`() {
        val domains = listOf("catalog", "requests", "orders", "identity", "reviews", "telegram", "push")
        val rules = mapOf(
            "dto" to domains + "common",
            "common" to domains,
            "catalog" to domains - "catalog",
            "requests" to domains - "requests",
            "orders" to domains - "orders",
            "identity" to domains - "identity",
            "reviews" to domains - "reviews",
        )
        val bad = rules.flatMap { (module, forbidden) ->
            violations(forbidden.map { Regex("import ru\\.lcdmaster\\.$it\\.") }, sources(module))
        }
        assertTrue(bad.isEmpty(), "Forbidden module dependencies: $bad")
    }

    @Test
    fun `classes live in layer packages`() {
        val layers = setOf("controller", "service", "dto", "config", "entity", "repo", "contract", "error", "util")
        val roots = setOf("ru.lcdmaster", "ru.lcdmaster.dto")
        val moduleRoots = modules.map { "ru.lcdmaster.$it" }.toSet()
        val bad = modules.flatMap { sources(it) }.filter { f ->
            val pkg = Regex("^package\\s+([\\w.]+)", RegexOption.MULTILINE).find(f.readText())?.groupValues?.get(1) ?: ""
            val metadata = f.fileName.toString() == METADATA && pkg in moduleRoots
            pkg !in roots && pkg.substringAfterLast('.') !in layers && !metadata
        }
        assertTrue(bad.isEmpty(), "Put classes into controller/service/dto/config/entity/repo: $bad")
    }

    @Test
    fun `no cyrillic letters in code`() {
        val cyrillic = Regex("[\\u0400-\\u04FF]")
        val files = walk(backend, setOf("kt", "kts")) + walk(project.resolve("frontend/src"), setOf("ts", "tsx")) +
            walk(project.resolve("frontend/tests"), setOf("ts", "tsx")) +
            Files.list(project.resolve("frontend")).use { s -> s.filter { it.extension == "ts" }.toList() }
        val bad = files.flatMap { f ->
            f.readText().lines().mapIndexedNotNull { i, line ->
                if (cyrillic.containsMatchIn(line)) "${backend.parent.relativize(f)}:${i + 1}" else null
            }
        }
        assertTrue(bad.isEmpty(), "Russian text belongs in messages.properties or ru.json:\n${bad.joinToString("\n")}")
    }

    @Test
    fun `every message code has a text`() {
        val messages = Properties().apply {
            Files.newBufferedReader(backend.resolve("app/src/main/resources/messages.properties"), Charsets.UTF_8).use { load(it) }
        }
        val used = mutableSetOf<String>()
        for (file in modules.flatMap { sources(it) }) {
            messageCode.findAll(file.readText()).forEach { used.add(it.groupValues[1]) }
        }
        // A key prefix ending with a dot (order.status.name.) is completed in code; its own test checks every key.
        val missing = used.filter { !it.endsWith(".") && messages.getProperty(it).isNullOrBlank() }
        assertTrue(used.isNotEmpty(), "No message codes found")
        assertTrue(missing.isEmpty(), "Codes without text in messages.properties: $missing")
    }

    @Test
    fun `message codes are declared only in Metadata kt`() {
        val bad = modules.flatMap { sources(it) }
            .filter { f -> f.fileName.toString() != METADATA && messageCode.containsMatchIn(f.readText()) }
        assertTrue(bad.isEmpty(), "Declare message codes as constants in Metadata.kt (AGENTS.md): $bad")
    }

    private companion object {
        const val METADATA = "Metadata.kt"
        /** Changelog 007 turned integer keys into UUIDs; older files keep autoIncrement in history. */
        const val LAST_INTEGER_KEYS = 6
    }
}
