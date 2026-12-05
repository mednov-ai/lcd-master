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

    private val modules = listOf("app", "dto", "common", "catalog", "requests", "identity", "reviews")

    private fun walk(dir: Path, extensions: Set<String>): List<Path> {
        if (!Files.exists(dir)) return emptyList()
        return Files.walk(dir).use { s ->
            s.filter { p ->
                val path = p.invariantSeparatorsPathString
                p.extension in extensions && "/build/" !in path && "/node_modules/" !in path && "/.gradle/" !in path
            }.toList()
        }
    }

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
    fun `domain modules do not import each other`() {
        val domains = listOf("catalog", "requests", "identity", "reviews")
        val rules = mapOf(
            "dto" to domains + "common",
            "common" to domains,
            "catalog" to domains - "catalog",
            "requests" to domains - "requests",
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
        val bad = modules.flatMap { sources(it) }.filter { f ->
            val pkg = Regex("^package\\s+([\\w.]+)", RegexOption.MULTILINE).find(f.readText())?.groupValues?.get(1) ?: ""
            pkg !in roots && pkg.substringAfterLast('.') !in layers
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
        val code = Regex("\"((?:error|catalog|request|auth|validation|review)\\.[a-z0-9.-]+)\"")
        val used = modules.flatMap { sources(it) }.flatMap { f -> code.findAll(f.readText()).map { it.groupValues[1] } }.toSet()
        val missing = used.filter { messages.getProperty(it).isNullOrBlank() }
        assertTrue(used.isNotEmpty(), "No message codes found")
        assertTrue(missing.isEmpty(), "Codes without text in messages.properties: $missing")
    }
}
