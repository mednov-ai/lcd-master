dependencies {
    api(project(":dto"))
    api("org.springframework.boot:spring-boot-starter-webmvc")
    api("org.springframework.boot:spring-boot-starter-validation")
    // @PreAuthorize on controllers of every module.
    api("org.springframework.security:spring-security-core")
    api("org.springframework.boot:spring-boot-starter-data-jpa")
    api("org.springframework.boot:spring-boot-starter-jackson")
    api("tools.jackson.module:jackson-module-kotlin")
}
