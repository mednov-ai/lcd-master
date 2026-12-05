# LCD-Master

Сайт сервисного центра LCD-Master. Он состоит из нескольких частей:

- поиск цены на ремонт;
- заявки;
- заказы на ремонт;
- админка;
- страница заказа по ссылке;
- мини-приложение Telegram.

Правила проекта и решения — в [AGENTS.md](AGENTS.md), планы изменений — в `openspec/changes/`.

```
backend/   Spring Boot (Kotlin, JDK 25), многомодульный Gradle, Liquibase
frontend/  React + TypeScript + Vite: сайт, админка, отслеживание, мини-приложение
deploy/    выкладка на тестовый стенд
sketches/  эскизы дизайна и логотип
```

## Локальный запуск (без Docker)

Нужно:
- JDK 25 — Gradle найдёт его через `org.gradle.java.installations.paths` в `~/.gradle/gradle.properties`;
- Node 24 или новее;
- PostgreSQL 16 (Homebrew `postgresql@16`).

### 1. База данных

```bash
brew install postgresql@16
```

```bash
brew services start postgresql@16
```

```bash
createuser -h 127.0.0.1 lcd --pwprompt
```

```bash
createdb -h 127.0.0.1 -O lcd lcd
```

По умолчанию backend ждёт базу `lcd` на `127.0.0.1:5432` с пользователем `lcd` и паролем `lcd`. Если у вас другие значения, задайте переменные `LCD_DB_URL`, `LCD_DB_USER` и `LCD_DB_PASSWORD`.

### 2. Backend

```bash
cd backend && ./gradlew :app:bootRun --args='--spring.profiles.active=dev'
```

- Backend слушает `127.0.0.1:8090`, API находится в `/lcd/api/v1`. Путь `/lcd` — как на тестовом стенде; для сайта в корне домена запустите с `LCD_CONTEXT_PATH=/`, а frontend соберите с `LCD_BASE_PATH=/`.
- Liquibase при старте создаёт схему и демо-каталог.
- В профиле `dev` есть Swagger UI: http://127.0.0.1:8090/lcd/swagger-ui.html, а cookie сессии работает без HTTPS.

Первый администратор. Пароль берётся из файла: в командной строке и в журнале его нет.

```bash
cd backend && ./gradlew :app:bootRun --args='--spring.profiles.active=dev --spring.main.web-application-type=none --lcd.bootstrap-admin=admin --lcd.bootstrap-password-file=/путь/к/файлу-с-паролем'
```

### 3. Frontend

```bash
cd frontend && npm ci
```

```bash
cd frontend && npm run dev
```

Откройте http://localhost:5173/lcd/. Dev-сервер Vite проксирует `/lcd/api` на backend (`127.0.0.1:8090`). Подробности — в [frontend/README.md](frontend/README.md).

## Проверки

```bash
cd backend && ./gradlew build
```

Сборка backend запускает detekt и тесты. Для интеграционных тестов нужен Docker: их база поднимается в Testcontainers.

```bash
cd frontend && npm run build && npm test
```

Сборка frontend проверяет типы и запускает ESLint.
