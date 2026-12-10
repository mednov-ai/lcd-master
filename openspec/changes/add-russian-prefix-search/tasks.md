## 1. База

- [x] 1.1 Миграция `016-search-words.yaml`: таблица `search_word` (`uuid`, `word` varchar(40) unique, `spellings` text[], `edited`, `version`), подключена в `db.changelog-master.yaml`; проверка: тест на Testcontainers применяет миграцию, `ArchitectureTest` зелёный (нет `autoIncrement`)
- [x] 1.2 Сущность `SearchWord` (`@UuidGenerator`, `text[]` через `@JdbcTypeCode(SqlTypes.ARRAY)`, `@Version`) и `SearchWordRepository`; проверка: интеграционный тест сохраняет и читает слово с тремя написаниями

## 2. Автоматические написания

- [x] 2.1 Ресурсы `catalog/src/main/resources/search/ru-spellings.yaml` (из `frontend/src/search/synonyms.json` плюс бренды миграции `014`, «гэлакси») и `translit.yaml` (сочетания, буквы, `y` в конце, варианты «е»/«э»); проверка: тест читает оба файла без ошибок
- [x] 2.2 `SpellingRules`: выделение слов (латинские буквы, от 2, нижний регистр) и автоматические написания = словарь ∪ правила, не больше 4 от правил, словарь первым; проверка: MockK/JUnit-тест — `infinix` → «инфиникс», `hot` → «хот», `xiaomi` содержит «сяоми», «шаоми», «ксиоми», `Galaxy A55` даёт только слово `galaxy`
- [x] 2.3 Константы в `ru.lcdmaster.catalog.Metadata` (`WORD_MIN`, `WORD_MAX`, `SPELLINGS_MAX = 10`, `SPELLING_MAX = 40`, `RULE_VARIANTS_MAX = 4`, путь ресурсов); проверка: detekt без новых замечаний
- [x] 2.4 `SearchWordService.refresh(names)` (добавляет только новые слова) и `rebuild()` (добавляет недостающие, пересчитывает и удаляет строки без `edited`); проверка: тест с MockK — ручная строка не меняется, лишняя автоматическая удаляется, лишняя ручная остаётся
- [x] 2.5 Вызовы `refresh` из `CatalogAdminService` (бренд и модель: создание, изменение) и из применения таблицы .xlsx в той же транзакции; `rebuild()` по `ApplicationReadyEvent`; проверка: интеграционный тест — после создания бренда Infinix с моделью Hot 30 есть слова `infinix` и `hot`, после применения таблицы с Nothing Phone 2 — `nothing` и `phone`

## 3. API

- [x] 3.1 `CatalogView.spellings` (только слова видимых брендов и моделей) в `PublicCatalogService`; проверка: тест — слово скрытой модели в ответе отсутствует
- [x] 3.2 DTO `SearchWordView` и `SearchWordInput` с проверками на аннотациях (`@NotNull`, `@Size`, `@Pattern` на элементах, константы из `Metadata`), контроллер `GET /admin/search-words` (`STAFF`), `PUT /admin/search-words/{id}` и `POST /admin/search-words/{id}/reset` (`ADMIN`) с `@Valid`; проверка: `RoleMatrixTest` со строками новых методов зелёный
- [x] 3.3 Сервис правки: повтор написания → `catalog.search-word.duplicate`, чужая версия → `stale()`, правка ставит `edited`, сброс возвращает автоматические и снимает `edited`; коды в `Metadata.kt`, тексты в `messages.properties`; проверка: тесты сервиса и тест «у каждого кода есть текст»
- [x] 3.4 Обновить OpenAPI-типы frontend (`schema.d.ts`); проверка: `npm run build` без ошибок типов

## 4. Поиск в браузере

- [x] 4.1 `search.ts`: `buildIndex(catalog)` — формы слов модели (латиница + `spellings[word]` + русские слова дополнительных названий); слово запроса — как есть и как короткий код из `lookalikes.json`; прежняя шкала точно/начало/опечатка; удалить `synonyms.json`; проверка: старые тесты `search.test.ts` проходят с написаниями в тестовом каталоге
- [x] 4.2 `MIN_QUERY_LENGTH = 2` и `queryReady(text)`; тесты: «с» → пусто, «са» → модели Samsung, «13» → модели с 13
- [x] 4.3 Тесты сценариев спецификации: «сяом ред» → Redmi; «шаоми», «ксиоми», «сяоми» → Xiaomi; «инфиникс хот» → Hot 30; «нафинг» с ручным написанием → Nothing; «самсуг а55» → A55; «гал» → Galaxy; «се» → iPhone SE
- [x] 4.4 Потребители передают написания и строят индекс один раз на каталог: `site/SearchBox.tsx` (список и «Модель не найдена» только при `queryReady`), `tg/ModelSearch.tsx`, `admin/orders/ModelPicker.tsx`, `admin/prices/FavoritesPage.tsx`; проверка: `npm run lint` и `npm test`

## 5. Вкладка «Поиск» в админке

- [x] 5.1 `SearchWordsPage.tsx` и вкладка «Поиск» после «Чаще всего чиним»: список (слово, написания через «;», «изменено вручную», число моделей), поиск по списку, тексты в `ru.json`; проверка: компонент не длиннее 80 строк на функцию, `npm run lint`
- [x] 5.2 Правка для администратора: поле написаний, «Сохранить», «Вернуть автоматические», ошибки у поля и плашкой; только чтение для остальных (`useCanEdit`); проверка: e2e `tests/admin/search-words.spec.ts` — правка, сброс, ошибка латиницы, вид мастера
- [x] 5.3 Раскладка `.adm-row`/`.field`; проверка: `tests/admin/layout.spec.ts` (`expectAligned`, 1440 и 375 px) включает вкладку «Поиск»

## 6. Проверка, документы, выкладка

- [x] 6.1 E2E сайта `tests/home.spec.ts`: «с» — подсказок нет; «са» — есть Samsung; «сяом ред» — выбор подсказки раскрывает цены; проверка: `npx playwright test tests/home.spec.ts` (Chromium и WebKit)
- [x] 6.2 Сборка `./gradlew build` (detekt, тесты, проверка русских букв в коде) и `npm run build`
- [x] 6.3 AGENTS.md: написания для поиска (таблица `search_word`, словарь и правила в `catalog/src/main/resources/search/`, вкладка «Поиск», только администратор правит), поиск по началу русского слова, подсказки со второго символа; русские данные поиска в ресурсах `catalog` — допустимое место для русского текста
- [ ] 6.4 Выкладка на стенд с `pg_dump`, проверка памяти службы, `npx playwright test -c playwright.stand.config.ts`, отчёт `deploy/reports/<дата>-russian-prefix-search.md`, состояние стенда в AGENTS.md
