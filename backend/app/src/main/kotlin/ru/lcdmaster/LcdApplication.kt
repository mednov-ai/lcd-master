package ru.lcdmaster

import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.context.properties.ConfigurationPropertiesScan
import org.springframework.boot.persistence.autoconfigure.EntityScan
import org.springframework.boot.runApplication
import org.springframework.data.jpa.repository.config.EnableJpaRepositories
import ru.lcdmaster.push.Metadata as PushMetadata
import ru.lcdmaster.push.service.VapidSigner

@SpringBootApplication
@ConfigurationPropertiesScan
@EntityScan("ru.lcdmaster")
@EnableJpaRepositories("ru.lcdmaster")
class LcdApplication

/**
 * `--lcd.push-generate-keys` prints a new VAPID key pair for lcd.env and exits, without a database
 * or a web server; nothing is saved.
 */
fun main(args: Array<String>) {
    if ("--" + PushMetadata.Vapid.GENERATE_FLAG in args) {
        val keys = VapidSigner.generateKeys()
        println("LCD_PUSH_VAPID_PUBLIC_KEY=" + keys.first)
        println("LCD_PUSH_VAPID_PRIVATE_KEY=" + keys.second)
        return
    }
    runApplication<LcdApplication>(*args)
}
