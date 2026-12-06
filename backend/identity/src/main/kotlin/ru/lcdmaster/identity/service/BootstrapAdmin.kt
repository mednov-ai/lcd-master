package ru.lcdmaster.identity.service

import java.nio.file.Files
import java.nio.file.Path
import java.time.Clock
import org.slf4j.LoggerFactory
import org.springframework.boot.ApplicationArguments
import org.springframework.boot.ApplicationRunner
import org.springframework.boot.SpringApplication
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.context.ConfigurableApplicationContext
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.stereotype.Component
import org.springframework.transaction.support.TransactionTemplate
import ru.lcdmaster.identity.entity.Account
import ru.lcdmaster.identity.repo.AccountRepository
import ru.lcdmaster.common.entity.StaffRole
import ru.lcdmaster.identity.Metadata

/** Result of creating the first administrator. */
enum class BootstrapResult { CREATED, ALREADY_EXISTS }

/**
 * Creates the first administrator during deployment:
 * `java -jar lcd.jar --spring.main.web-application-type=none --lcd.bootstrap-admin=<login> --lcd.bootstrap-password-file=<file>`,
 * optionally `--lcd.bootstrap-roles=ADMIN,MASTER,SELLER` (ADMIN is required, it is the default).
 * The password is read from a private file and never printed. An existing account is left unchanged.
 */
@Component
class AdminBootstrapper(
    private val accounts: AccountRepository,
    private val encoder: PasswordEncoder,
    private val clock: Clock,
    private val tx: TransactionTemplate,
) {
    fun bootstrap(
        username: String,
        passwordFile: Path,
        roles: Set<StaffRole> = setOf(StaffRole.ADMIN),
    ): BootstrapResult {
        require(StaffRole.ADMIN in roles) { "Roles of the first administrator must include ADMIN" }
        require(username.matches(Regex(Metadata.Account.USERNAME_PATTERN))) {
            "Login: 3-${Metadata.Account.USERNAME_MAX} chars, latin letters, digits, . _ -"
        }
        val password = Files.readString(passwordFile).trimEnd('\n', '\r')
        require(password.length in Metadata.Account.PASSWORD_MIN..Metadata.Account.PASSWORD_MAX) {
            "Password in the file must be ${Metadata.Account.PASSWORD_MIN}-${Metadata.Account.PASSWORD_MAX} chars"
        }
        return tx.execute { create(username, password, roles) }!!
    }

    private fun create(username: String, password: String, roles: Set<StaffRole>): BootstrapResult {
        if (accounts.existsByUsernameIgnoreCase(username)) return BootstrapResult.ALREADY_EXISTS
        val now = clock.instant()
        val account = Account(username, encoder.encode(password)!!, now, now)
        account.roles = roles.toMutableSet()
        accounts.save(account)
        return BootstrapResult.CREATED
    }
}

@Component
@ConditionalOnProperty("lcd.bootstrap-admin")
class BootstrapAdminRunner(
    private val bootstrapper: AdminBootstrapper,
    private val context: ConfigurableApplicationContext,
) : ApplicationRunner {
    private val log = LoggerFactory.getLogger(javaClass)

    override fun run(args: ApplicationArguments) {
        val env = context.environment
        val username = env.getRequiredProperty("lcd.bootstrap-admin")
        val file = Path.of(env.getRequiredProperty("lcd.bootstrap-password-file"))
        val roles = parseRoles(env.getProperty("lcd.bootstrap-roles", StaffRole.ADMIN.name))
        val result = bootstrapper.bootstrap(username, file, roles)
        log.info("Bootstrap admin '{}': {}", username, result)
        if (env.getProperty("lcd.bootstrap-exit", Boolean::class.java, true))
            System.exit(SpringApplication.exit(context, { 0 }))
    }
}

/** "ADMIN, MASTER,SELLER" -> the roles; an unknown name stops the command. */
internal fun parseRoles(text: String): Set<StaffRole> {
    val roles = mutableSetOf<StaffRole>()
    for (part in text.split(",")) {
        val name = part.trim()
        if (name.isNotEmpty()) roles.add(StaffRole.valueOf(name.uppercase()))
    }
    return roles
}
