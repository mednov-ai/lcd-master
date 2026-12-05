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
 * `java -jar lcd.jar --spring.main.web-application-type=none --lcd.bootstrap-admin=<login> --lcd.bootstrap-password-file=<file>`.
 * The password is read from a private file and never printed. An existing account is left unchanged.
 */
@Component
class AdminBootstrapper(
    private val accounts: AccountRepository,
    private val encoder: PasswordEncoder,
    private val clock: Clock,
    private val tx: TransactionTemplate,
) {
    fun bootstrap(username: String, passwordFile: Path): BootstrapResult {
        require(username.matches(Regex(Metadata.Account.USERNAME_PATTERN))) {
            "Login: 3-${Metadata.Account.USERNAME_MAX} chars, latin letters, digits, . _ -"
        }
        val password = Files.readString(passwordFile).trimEnd('\n', '\r')
        require(password.length in Metadata.Account.PASSWORD_MIN..Metadata.Account.PASSWORD_MAX) {
            "Password in the file must be ${Metadata.Account.PASSWORD_MIN}-${Metadata.Account.PASSWORD_MAX} chars"
        }
        return tx.execute { create(username, password) }!!
    }

    private fun create(username: String, password: String): BootstrapResult {
        if (accounts.existsByUsernameIgnoreCase(username)) return BootstrapResult.ALREADY_EXISTS
        val now = clock.instant()
        val account = Account(username, encoder.encode(password)!!, now, now)
        account.roles = mutableSetOf(StaffRole.ADMIN)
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
        val result = bootstrapper.bootstrap(username, file)
        log.info("Bootstrap admin '{}': {}", username, result)
        if (env.getProperty("lcd.bootstrap-exit", Boolean::class.java, true))
            System.exit(SpringApplication.exit(context, { 0 }))
    }
}
