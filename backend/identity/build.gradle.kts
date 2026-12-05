dependencies {
    implementation(project(":common"))
    api("org.springframework.boot:spring-boot-starter-security")
    api("org.springframework.security:spring-security-webauthn")
    implementation("org.springframework.boot:spring-boot-starter-session-jdbc")
    implementation(libs.bouncycastle)
    testImplementation(libs.springmockk)
    testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
    testImplementation("org.springframework.security:spring-security-test")
}
