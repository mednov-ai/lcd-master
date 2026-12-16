package ru.lcdmaster

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.beans.factory.annotation.Qualifier
import org.springframework.core.annotation.AnnotatedElementUtils
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping
import ru.lcdmaster.common.Metadata.Access
import ru.lcdmaster.support.IntegrationTest

/**
 * Table "admin API method x role" from specs/staff-roles. Every /api/v1/admin method must be listed here:
 * a new method without a row fails the test, so access is decided on purpose, not by default.
 */
class RoleMatrixTest : IntegrationTest() {
    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    lateinit var mappings: RequestMappingHandlerMapping

    private val expected = mapOf(
        "GET /api/v1/admin/brands" to Access.STAFF,
        "POST /api/v1/admin/brands" to Access.ADMIN,
        "PUT /api/v1/admin/brands/{id}" to Access.ADMIN,
        "DELETE /api/v1/admin/brands/{id}" to Access.ADMIN,
        "GET /api/v1/admin/models" to Access.STAFF,
        "GET /api/v1/admin/models/{id}" to Access.STAFF,
        "POST /api/v1/admin/models" to Access.ADMIN,
        "PUT /api/v1/admin/models/{id}" to Access.ADMIN,
        "GET /api/v1/admin/services" to Access.STAFF,
        "POST /api/v1/admin/services" to Access.ADMIN,
        "PUT /api/v1/admin/services/{id}" to Access.ADMIN,
        "DELETE /api/v1/admin/services/{id}" to Access.ADMIN,
        "GET /api/v1/admin/models/{id}/tariffs" to Access.STAFF,
        "PUT /api/v1/admin/models/{id}/tariffs" to Access.ADMIN,
        "GET /api/v1/admin/brands/{id}/prices" to Access.STAFF,
        "PUT /api/v1/admin/brands/{id}/prices" to Access.ADMIN,
        "GET /api/v1/admin/prices/sheet" to Access.ADMIN,
        "POST /api/v1/admin/prices/sheet/check" to Access.ADMIN,
        "POST /api/v1/admin/prices/sheet/apply" to Access.ADMIN,
        "GET /api/v1/admin/favorites" to Access.STAFF,
        "PUT /api/v1/admin/favorites" to Access.ADMIN,
        "GET /api/v1/admin/search-words" to Access.STAFF,
        "PUT /api/v1/admin/search-words/{id}" to Access.ADMIN,
        "POST /api/v1/admin/search-words/{id}/reset" to Access.ADMIN,
        "GET /api/v1/admin/requests" to Access.SELLER,
        "POST /api/v1/admin/requests/{id}/take" to Access.SELLER,
        "POST /api/v1/admin/requests/{id}/visit" to Access.SELLER,
        "POST /api/v1/admin/requests/{id}/cancel" to Access.SELLER,
        "POST /api/v1/admin/requests/{id}/reopen" to Access.SELLER,
        "GET /api/v1/admin/requests/{id}/events" to Access.SELLER,
        "POST /api/v1/admin/requests/{id}/notes" to Access.SELLER,
        "POST /api/v1/admin/requests" to Access.SELLER,
        "POST /api/v1/admin/requests/{id}/contact" to Access.SELLER,
        "POST /api/v1/admin/requests/{id}/contact-channel" to Access.SELLER,
        "GET /api/v1/admin/requests/waiting" to Access.SELLER,
        "GET /api/v1/admin/requests/reminders" to Access.SELLER,
        "GET /api/v1/admin/requests/response-speed" to Access.ADMIN,
        "GET /api/v1/admin/message-templates" to Access.STAFF,
        "PUT /api/v1/admin/message-templates/{kind}" to Access.ADMIN,
        "POST /api/v1/admin/orders/{id}/contact" to Access.STAFF,
        "POST /api/v1/admin/orders/{id}/contact-channel" to Access.STAFF,
        "GET /api/v1/admin/orders/reminders" to Access.SELLER,
        "GET /api/v1/admin/orders/counts" to Access.STAFF,
        "GET /api/v1/admin/requests/counts" to Access.SELLER,
        "GET /api/v1/admin/telegram/me" to Access.SELLER,
        "POST /api/v1/admin/telegram/me/link" to Access.SELLER,
        "DELETE /api/v1/admin/telegram/me" to Access.SELLER,
        "GET /api/v1/admin/telegram/staff" to Access.ADMIN,
        "DELETE /api/v1/admin/telegram/staff/{accountId}" to Access.ADMIN,
        "GET /api/v1/admin/push" to Access.SELLER,
        "POST /api/v1/admin/push/devices" to Access.SELLER,
        "DELETE /api/v1/admin/push/devices/{id}" to Access.SELLER,
        "POST /api/v1/admin/push/test" to Access.SELLER,
        "GET /api/v1/admin/reviews" to Access.ADMIN,
        "PATCH /api/v1/admin/reviews/{id}" to Access.ADMIN,
        "GET /api/v1/admin/points" to Access.STAFF,
        "POST /api/v1/admin/customers/lookup" to Access.SELLER,
        "POST /api/v1/admin/orders" to Access.SELLER,
        "GET /api/v1/admin/orders" to Access.STAFF,
        "GET /api/v1/admin/orders/{id}" to Access.STAFF,
        "POST /api/v1/admin/orders/{id}/tracking-code" to Access.ADMIN,
        "POST /api/v1/admin/orders/{id}/status" to Access.STAFF,
        "GET /api/v1/admin/masters" to Access.STAFF,
        "POST /api/v1/admin/orders/{id}/take" to Access.MASTER,
        "PUT /api/v1/admin/orders/{id}/master" to Access.SELLER,
        "PUT /api/v1/admin/orders/{id}/diagnosis" to Access.STAFF,
        "POST /api/v1/admin/orders/{id}/items" to Access.STAFF,
        "PUT /api/v1/admin/orders/{id}/items/{itemId}" to Access.STAFF,
        "DELETE /api/v1/admin/orders/{id}/items/{itemId}" to Access.STAFF,
        "POST /api/v1/admin/orders/{id}/agree" to Access.SELLER,
        "POST /api/v1/admin/orders/{id}/issue" to Access.SELLER,
        "POST /api/v1/admin/orders/{id}/comments" to Access.STAFF,
        "GET /api/v1/admin/staff" to Access.ADMIN,
        "POST /api/v1/admin/staff" to Access.ADMIN,
        "PUT /api/v1/admin/staff/{id}" to Access.ADMIN,
        "POST /api/v1/admin/staff/{id}/password" to Access.ADMIN,
        "GET /api/v1/admin/security/passkeys" to Access.STAFF,
        "POST /api/v1/admin/security/passkeys/options" to Access.STAFF,
        "POST /api/v1/admin/security/passkeys" to Access.STAFF,
        "PATCH /api/v1/admin/security/passkeys/{id}" to Access.STAFF,
        "DELETE /api/v1/admin/security/passkeys/{id}" to Access.STAFF,
        "POST /api/v1/admin/security/password" to Access.SIGNED_IN,
    )

    /** Effective rule of each admin handler: the method annotation, else the class annotation. */
    private fun actual(): Map<String, String?> {
        val result = sortedMapOf<String, String?>()
        for ((info, handler) in mappings.handlerMethods) {
            val paths = info.pathPatternsCondition?.patternValues ?: emptySet()
            for (path in paths) {
                if (!path.startsWith("/api/v1/admin")) continue
                val rule = AnnotatedElementUtils.findMergedAnnotation(handler.method, PreAuthorize::class.java)
                    ?: AnnotatedElementUtils.findMergedAnnotation(handler.beanType, PreAuthorize::class.java)
                for (method in info.methodsCondition.methods) {
                    result["${method.name} $path"] = rule?.value
                }
            }
        }
        return result
    }

    @Test
    fun `every admin method has the role rule from the table`() {
        assertEquals(expected.toSortedMap(), actual())
    }
}
