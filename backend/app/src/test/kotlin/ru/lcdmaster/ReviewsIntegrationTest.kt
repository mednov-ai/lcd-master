package ru.lcdmaster

import java.util.UUID
import java.nio.file.Files
import java.time.Clock
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.transaction.support.TransactionTemplate
import ru.lcdmaster.identity.service.AdminBootstrapper
import ru.lcdmaster.reviews.config.ReviewsProperties
import ru.lcdmaster.reviews.repo.ReviewRepository
import ru.lcdmaster.reviews.repo.ReviewSourceRepository
import ru.lcdmaster.reviews.service.ReviewsUpdater
import ru.lcdmaster.support.IntegrationTest

class ReviewsIntegrationTest : IntegrationTest() {
    @Autowired lateinit var props: ReviewsProperties
    @Autowired lateinit var sources: ReviewSourceRepository
    @Autowired lateinit var reviews: ReviewRepository
    @Autowired lateinit var tx: TransactionTemplate
    @Autowired lateinit var clock: Clock
    @Autowired lateinit var bootstrapper: AdminBootstrapper

    private val html = javaClass.getResource("/widget/widget.html")!!.readText(Charsets.UTF_8)

    private fun updater() = ReviewsUpdater(props, { html }, sources, reviews, tx, clock)

    @Test
    fun `daily update stores reviews once and site shows only five stars`() {
        val org = props.organizations.first()
        val first = updater().update(org)
        val second = updater().update(org)
        assertEquals(4, first.added)
        assertEquals(0, second.added)

        val page = client("10.20.0.1").get("/api/v1/reviews")
        assertEquals(200, page.status)
        val shown = page.json!!["reviews"]
        // Fixture has two five-star reviews, one 4 and one 4.5 star review.
        assertEquals(2, (0 until shown.size()).count { shown[it]["orgId"].asString() == org })
        assertEquals(349, page.json!!["sources"][0]["reviewsCount"].asInt())
    }

    @Test
    fun `hidden review stays hidden after the next update`() {
        val org = props.organizations.last()
        updater().update(org)
        val target = reviews.findAll().first { it.orgId == org && it.stars.toInt() == 5 }

        val staff = staffClient()
        val changed = staff.patch("/api/v1/admin/reviews/${target.id}", mapOf("hidden" to true, "version" to target.version))
        assertEquals(200, changed.status)
        updater().update(org)

        val shown = client("10.20.0.3").get("/api/v1/reviews").json!!["reviews"]
        val ids = (0 until shown.size()).map { UUID.fromString(shown[it]["id"].asString()) }
        assertTrue(target.id!! !in ids)
    }

    @Test
    fun `admin list needs login and public config is open`() {
        assertEquals(401, client("10.20.0.4").get("/api/v1/admin/reviews").status)
        val config = client("10.20.0.4").get("/api/v1/site-config")
        assertEquals(200, config.status)
        assertTrue(config.json!!["yandexMapsKey"].isNull)
    }

    private fun staffClient(): ru.lcdmaster.support.ApiClient {
        val file = Files.createTempFile("pw", ".txt")
        Files.writeString(file, "Staff-password-1")
        bootstrapper.bootstrap("staff", file)
        return client("10.20.0.2").also {
            it.post("/api/v1/auth/password", mapOf("username" to "staff", "password" to "Staff-password-1"))
        }
    }
}
