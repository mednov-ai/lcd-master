package ru.lcdmaster.orders.config

import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Configuration
import ru.lcdmaster.orders.Metadata

/** Settings under lcd.orders. [defaultWarrantyDays] is offered at issue; the seller may change it. */
@ConfigurationProperties(Metadata.Settings.PREFIX)
data class OrdersProperties(
    val defaultWarrantyDays: Int = Metadata.Defaults.WARRANTY_DAYS,
)

@Configuration
@EnableConfigurationProperties(OrdersProperties::class)
class OrdersConfiguration
