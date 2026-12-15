plugins { id("org.springframework.boot") }

springBoot { mainClass.set("ru.lcdmaster.LcdApplicationKt") }

tasks.named<org.springframework.boot.gradle.tasks.bundling.BootJar>("bootJar") { archiveFileName.set("lcd.jar") }
tasks.named<Jar>("jar") { enabled = false }

dependencies {
    implementation(project(":common"))
    implementation(project(":catalog"))
    implementation(project(":requests"))
    implementation(project(":orders"))
    implementation(project(":identity"))
    implementation(project(":reviews"))
    implementation(project(":telegram"))
    implementation(project(":push"))
    implementation("org.springframework.boot:spring-boot-starter-actuator")
    implementation("org.springframework.boot:spring-boot-starter-liquibase")
    implementation("org.springframework.boot:spring-boot-starter-session-jdbc")
    implementation(libs.springdoc)
    runtimeOnly("org.postgresql:postgresql")
    testImplementation(libs.springmockk)
    testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
    testImplementation("org.springframework.boot:spring-boot-testcontainers")
    testImplementation("org.springframework.security:spring-security-test")
    testImplementation("org.testcontainers:testcontainers-postgresql")
    testImplementation("org.testcontainers:testcontainers-junit-jupiter")
    // Price sheet tests read and edit the downloaded .xlsx.
    testImplementation(libs.poi.ooxml)
}
