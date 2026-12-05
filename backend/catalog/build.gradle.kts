dependencies {
    implementation(project(":common"))
    implementation("org.springframework.boot:spring-boot-starter-security")
    testImplementation(libs.springmockk)
    testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
}
