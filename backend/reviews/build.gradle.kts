dependencies {
    implementation(project(":common"))
    implementation(libs.jsoup)
    testImplementation(libs.springmockk)
    testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
}
