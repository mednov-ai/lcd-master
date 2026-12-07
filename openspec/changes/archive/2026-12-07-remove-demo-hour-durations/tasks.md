## 1. База

- [x] 1.1 Миграция `012-demo-off-duration-minutes.yaml`:
  - предусловие «нет текстовых сроков» (`sqlCheck`, `onFail: HALT`);
  - удалить `model_price.demo`;
  - добавить `duration_minutes integer`, удалить `duration_text`.

  Подключить в `db.changelog-master.yaml`. Проверка: интеграционный тест миграций на Testcontainers — колонки на месте, начальные цены сохранились. Отдельный тест: база с текстовым сроком останавливает миграцию, а колонки остаются.
- [x] 1.2 Сущность `ModelPrice`: убрать `demo`, `durationText` → `durationMinutes: Int?`; убрать запрос числа демо-цен из репозитория. Проверка: `./gradlew :catalog:test` компилируется и проходит.

## 2. Backend: цены и API

- [x] 2.1 DTO и `Metadata.kt`:
  - убрать `demo` из `TariffInput`, тарифа, `GridCell`, `ServicePriceView`, `ModelPricesView`;
  - `durationText` → `durationMinutes` с `@field:Min(1)` и `@field:Max(Metadata.Limits.DURATION_MAX_MINUTES)` и кодом сообщения;
  - удалить `Limits.DURATION_MAX` (60 символов).

  Проверка: тест контроллера — `durationMinutes = 0` и `43201` дают ошибку у поля `durationMinutes`.
- [x] 2.2 `PriceWriter`, `CatalogAdminService`, `BrandPriceService`, `PublicCatalogService` без «демо»; публичные цены отдают `durationMinutes`. Проверка: MockK-тесты `PriceWriter` и сервисов обновлены, тест «смена цены снимает демо» удалён, новый тест — срок 30 минут сохраняется и отдаётся на сайт.
- [x] 2.3 Удалить `GET /api/v1/admin/stats`, `CatalogStats` и строку в `RoleMatrixTest`. Проверка: `RoleMatrixTest` и `ArchitectureTest` зелёные.

## 3. Backend: таблица .xlsx

- [x] 3.1 Выгрузка:
  - без столбца «Демо», группировка без «демо»;
  - срок — число часов с форматом `0.##`.

  Проверка: тест читает файл через POI — нет столбца «Демо», 30 минут → `0.5` числом.
- [x] 3.2 Чтение и план:
  - `readDuration` — число или текст с запятой или точкой и «ч», ошибка `catalog.sheet.error.duration-bad`;
  - убрать `DemoMark`, `demoOf()`, `SheetField.DEMO`, коды и тексты «демо»;
  - столбец «Демо» пропускается (`Sheet.LEGACY_DEMO_COLUMN`).

  Проверка:
  - `CellReadTest` с параметрами: `0,5`, `0.5`, `1,5 ч`, `2`, `0`, `-1`, `721`, `быстро`;
  - интеграционный тест — круг «выгрузка → загрузка» ничего не меняет;
  - файл со столбцом «Демо» загружается без ошибок.
- [x] 3.3 `./gradlew build` зелёный, detekt без новых замечаний. Устаревшие места убраны из baseline. Снимок OpenAPI обновлён, `npm run api:generate`.

## 4. Frontend

- [x] 4.1 `src/site/duration.ts`:
  - `formatDuration(minutes)`;
  - `parseHours(text)` → минуты или ошибка;
  - `hoursText(minutes)` для поля.

  Тексты в `ru.json`. Проверка — Vitest:
  - 30 → «30 мин», 60 → «1 ч», 90 → «1 ч 30 мин», 2880 → «48 ч»;
  - `0,5` → 30, `1.5 ч` → 90, `0` / `-1` / `721` / `быстро` → ошибка;
  - 20 → «0,33» → 20.
- [x] 4.2 Сайт: строка услуги показывает `formatDuration`, пометка «Демо-цены» и `hasDemo` удалены. Мини-приложение: срок через `formatDuration`, строка о демо-ценах удалена. Проверка: Vitest `prices.test.ts` обновлён; Playwright сайта — у услуги со сроком 30 минут видно «30 мин», «Демо» на странице нет.
- [x] 4.3 Админка:
  - страница модели — поле «Срок, ч» с подсказкой, ошибка у поля, без отметки «Демо»;
  - сетка — без отметок демо;
  - «Цены» — без плашки демо-цен;
  - отчёт таблицы — без поля «Демо», срок показан через `formatDuration`.

  Удалить ключи `ru.json` и стили «демо». Проверка:
  - Vitest `tariffs.test.ts` и `gridModel.test.ts` обновлены;
  - Playwright админки — ввести срок «0,5», сохранить, на сайте «30 мин»; «0» даёт ошибку у поля;
  - `sheet.spec.ts`, `grid.spec.ts`, `prices.spec.ts` зелёные.

## 5. Документы и проверка

- [x] 5.1 AGENTS.md:
  - убрать «на тестовом стенде показываем демо-цены с пометкой „демо“» и «демо» в описании таблицы .xlsx;
  - записать решение 07.12.2026 об отказе от «демо» и срок в часах с показом «30 мин» / «1 ч 30 мин».

  Проверка: `grep -n "демо" AGENTS.md` находит только запись о решении.
- [x] 5.2 Незавершённое изменение `add-price-sheet`: убрать «демо» из ключа группировки и сценариев. Проверка: `openspec validate add-price-sheet` без ошибок.
- [x] 5.3 Полная проверка локально: `./gradlew build`, `npm run build`, Vitest, Playwright сайта и админки. Проверка: все команды зелёные, `grep -rni demo` по `backend/*/src/main` и `frontend/src` находит только changeset 002, контекст `demo-seed` и `LEGACY_DEMO_COLUMN`.
