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
        require(username.matches(Regex("[A-Za-z0-9._-]{3,60}"))) { "Login: 3-60 chars, latin letters, digits, . _ -" }
        val password = Files.readString(passwordFile).trimEnd('\n', '\r')
        require(password.length in 8..128) { "Password in the file must be 8-128 chars" }
        return tx.execute {
            if (accounts.existsByUsernameIgnoreCase(username)) BootstrapResult.ALREADY_EXISTS
            else {
                val now = clock.instant()
                accounts.save(Account(username, encoder.encode(password)!!, now, now))
                BootstrapResult.CREATED
            }
        }!!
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
