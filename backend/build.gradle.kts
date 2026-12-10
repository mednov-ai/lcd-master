import org.jetbrains.kotlin.gradle.dsl.KotlinJvmProjectExtension
import org.jetbrains.kotlin.allopen.gradle.AllOpenExtension

plugins {
    alias(libs.plugins.kotlin.jvm) apply false
    alias(libs.plugins.kotlin.spring) apply false
    alias(libs.plugins.kotlin.jpa) apply false
    alias(libs.plugins.spring.boot) apply false
    alias(libs.plugins.dependency.management) apply false
    alias(libs.plugins.detekt) apply false
}

val bootVersion = libs.versions.spring.boot.get()
val kotlinVersion = libs.versions.kotlin.get()
val catalog = libs

allprojects {
    group = "ru.lcdmaster"
    version = "0.1.0"
    repositories { mavenCentral() }
}

subprojects {
    apply(plugin = "org.jetbrains.kotlin.jvm")
    apply(plugin = "org.jetbrains.kotlin.plugin.spring")
    apply(plugin = "org.jetbrains.kotlin.plugin.jpa")
    apply(plugin = "io.spring.dependency-management")
    apply(plugin = "dev.detekt")

    extensions.configure<dev.detekt.gradle.extensions.DetektExtension> {
        buildUponDefaultConfig.set(true)
        config.setFrom(rootProject.file("config/detekt/detekt.yml"))
        baseline.set(file("detekt-baseline.xml"))
        parallel.set(true)
    }
    // detekt runs on its own Kotlin compiler; keep the BOM from bumping it to the project's Kotlin version.
    configurations.matching { it.name == "detekt" }.configureEach {
        resolutionStrategy.eachDependency {
            if (requested.group == "org.jetbrains.kotlin") {
                useVersion(dev.detekt.gradle.plugin.getSupportedKotlinVersion())
            }
        }
    }

    extensions.configure<io.spring.gradle.dependencymanagement.dsl.DependencyManagementExtension> {
        imports {
            // Otherwise the Spring Boot BOM downgrades Kotlin artifacts, including the compiler itself.
            mavenBom("org.springframework.boot:spring-boot-dependencies:$bootVersion") {
                bomProperty("kotlin.version", kotlinVersion)
            }
        }
    }
    extensions.configure<KotlinJvmProjectExtension> {
        jvmToolchain(25)
        compilerOptions {
            freeCompilerArgs.addAll(
                "-Xjsr305=strict",
                "-Xannotation-default-target=param-property",
                // Annotations on type arguments (List<@Size String>) reach the bytecode, so element checks run.
                "-Xemit-jvm-type-annotations",
            )
        }
    }
    // JPA entities must be open for Hibernate lazy proxies.
    extensions.configure<AllOpenExtension> {
        annotation("jakarta.persistence.Entity")
        annotation("jakarta.persistence.MappedSuperclass")
        annotation("jakarta.persistence.Embeddable")
    }
    tasks.withType<Test>().configureEach {
        useJUnitPlatform()
        systemProperty("user.timezone", "UTC")
    }
    dependencies {
        "implementation"("org.jetbrains.kotlin:kotlin-reflect")
        "testImplementation"("org.springframework.boot:spring-boot-starter-test")
        "testImplementation"(catalog.mockk)
        "testRuntimeOnly"("org.junit.platform:junit-platform-launcher")
    }
}
