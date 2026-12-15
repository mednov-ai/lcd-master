pluginManagement {
    repositories {
        gradlePluginPortal()
        mavenCentral()
    }
}

rootProject.name = "lcd-master"

include("app", "dto", "common", "catalog", "requests", "orders", "identity", "reviews", "telegram", "push")
