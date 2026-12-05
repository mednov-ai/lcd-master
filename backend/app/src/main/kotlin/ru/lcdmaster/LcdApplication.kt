package ru.lcdmaster

import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.context.properties.ConfigurationPropertiesScan
import org.springframework.boot.persistence.autoconfigure.EntityScan
import org.springframework.boot.runApplication
import org.springframework.data.jpa.repository.config.EnableJpaRepositories

@SpringBootApplication
@ConfigurationPropertiesScan
@EntityScan("ru.lcdmaster")
@EnableJpaRepositories("ru.lcdmaster")
class LcdApplication

fun main(args: Array<String>) {
    runApplication<LcdApplication>(*args)
}
