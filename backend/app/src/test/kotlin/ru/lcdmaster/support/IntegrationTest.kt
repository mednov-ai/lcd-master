package ru.lcdmaster.support

import java.net.CookieManager
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import jakarta.servlet.ServletContext
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.test.web.server.LocalServerPort
import org.springframework.boot.testcontainers.service.connection.ServiceConnection
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Import
import org.springframework.boot.test.context.TestConfiguration
import org.springframework.test.context.ActiveProfiles
import org.testcontainers.postgresql.PostgreSQLContainer
import tools.jackson.databind.JsonNode
import tools.jackson.databind.json.JsonMapper

@TestConfiguration(proxyBeanMethods = false)
class PostgresContainerConfig {
    @Bean
    @ServiceConnection
    fun postgres(): PostgreSQLContainer = PostgreSQLContainer("postgres:16-alpine")
}

/** Full application on a random port with PostgreSQL 16 in Testcontainers (same version as on the server). */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import(PostgresContainerConfig::class)
abstract class IntegrationTest {
    @LocalServerPort var port: Int = 0
    @Autowired lateinit var json: JsonMapper
    @Autowired lateinit var servletContext: ServletContext

    /** Address of the application root: the context path comes from LCD_CONTEXT_PATH ("" at the domain root). */
    val root: String get() = "http://127.0.0.1:$port${servletContext.contextPath}"

    fun client(forwardedFor: String = "10.0.0.1") = ApiClient(root, json, forwardedFor)
}

data class ApiResponse(
    val status: Int,
    val body: String,
    val json: JsonNode?,
    val headers: Map<String, List<String>> = emptyMap(),
) {
    fun header(name: String): String? = headers.entries.firstOrNull { it.key.equals(name, true) }?.value?.firstOrNull()
}

/** HTTP client with cookies and CSRF, like a browser. */
class ApiClient(private val base: String, private val mapper: JsonMapper, private val forwardedFor: String) {
    private val cookies = CookieManager()
    private val http = HttpClient.newBuilder().cookieHandler(cookies).build()
    private var csrf: String? = null

    fun get(path: String) = send("GET", path, null)

    fun post(path: String, body: Any? = null, withCsrf: Boolean = true) = send("POST", path, body, withCsrf)

    fun put(path: String, body: Any?) = send("PUT", path, body)

    fun patch(path: String, body: Any?) = send("PATCH", path, body)

    fun delete(path: String, body: Any? = null) = send("DELETE", path, body)

    fun refreshCsrf() {
        csrf = get("/api/v1/auth/csrf").json!!["token"].asString()
    }

    fun cookieNames(): List<String> = cookies.cookieStore.cookies.map { it.name }

    fun cookie(name: String): String? = cookies.cookieStore.cookies.firstOrNull { it.name == name }?.value

    fun send(
        method: String,
        path: String,
        body: Any?,
        withCsrf: Boolean = true,
        headers: Map<String, String> = emptyMap(),
    ): ApiResponse {
        if (withCsrf && method != "GET" && csrf == null) refreshCsrf()
        val builder = HttpRequest.newBuilder(URI.create(base + path))
            .header("Accept", "application/json")
            .header("X-Forwarded-For", forwardedFor)
        if (withCsrf && method != "GET") builder.header("X-XSRF-TOKEN", csrf!!)
        for ((name, value) in headers) builder.header(name, value)
        val publisher = if (body == null) HttpRequest.BodyPublishers.noBody()
        else {
            builder.header("Content-Type", "application/json")
            HttpRequest.BodyPublishers.ofString(if (body is String) body else mapper.writeValueAsString(body))
        }
        val response = http.send(builder.method(method, publisher).build(), HttpResponse.BodyHandlers.ofString())
        val text = response.body()
        val node = if (text.isNotBlank() && text.trimStart().let { it.startsWith("{") || it.startsWith("[") })
            mapper.readTree(text) else null
        return ApiResponse(response.statusCode(), text, node, response.headers().map())
    }
}
