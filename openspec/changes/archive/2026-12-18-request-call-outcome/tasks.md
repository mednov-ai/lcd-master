## 1. Данные заявки

- [x] 1.1 Миграция `019-request-outcome.yaml`: колонки визита и отказа в `repair_request`, индекс `(status, visit_at)`, таблица `request_event`. Сущности: поля в `RepairRequest`, enum `CancelReason`, `RequestEvent` и репозиторий. Проверка: тест миграций на PostgreSQL, `ArchitectureTest`.
- [x] 1.2 `RequestStatus.WAITING` и `RequestStatus.next()` по таблице из design.md. Проверка: unit-тест переходов (все пары «из → в»).
- [x] 1.3 `common.ServicePoints` и реализация в `orders`. Проверка: unit-тест (есть точка, нет точки).

## 2. Действия с заявкой

- [x] 2.1 `RequestService`: `take`, `visit`, `cancel`, `reopen`, `addNote`, `events`. В каждом проверка перехода и версии, запись в `request_event` с автором из `StaffDirectory`, событие `RepairRequestStatusChanged`. Коды ошибок — в `Metadata.Errors`, тексты — в `messages.properties`. Проверка: `RequestServiceTest` по сценариям спецификации («Недопустимый переход», «Время в прошлом», «Другое без комментария», «Вернуть в работу», «Заметка о звонке»).
- [x] 2.2 `RequestOrders`: `take(requestId, staffName)` пишет историю с `via = TELEGRAM`; `linkOrder` принимает только открытые статусы, получает номер заказа и пишет его в историю. Проверка: `RequestOrdersTest` («Взяли в Telegram», «Заявка с отказом»).
- [x] 2.3 Список: `visitsToday`, сортировка по `visit_at` для `WAITING`, новые поля в `RequestView`. Проверка: интеграционный тест репозитория (визит сегодня по Москве попадает в счётчик, вчерашний — нет).
- [x] 2.4 `AdminRequestController`: шесть методов из design.md с DTO и `@Valid`, удалить `PATCH /{id}`. Строки в `RoleMatrixTest`. Проверка: `RoleMatrixTest`, мастер получает 403.

## 3. Заказ и Telegram

- [x] 3.1 `OrderService.create` передаёт номер в `linkOrder`. Ошибка у `requestId` для закрытой заявки. Проверка: `OrderServiceTest`.
- [x] 3.2 `RequestNotice`: визит, точка, причина, номер заказа. `BotTexts.request` строит строку итога. Проверка: `BotTextsTest` по сценариям «Договорились о визите» и «Отказ», кнопка «Взял» только у новой.

## 4. Админка

- [x] 4.1 Обновить `openapi.json` и `schema.d.ts`, тексты в `ru.json` (статус «Ждём клиента», «Отказ», причины, действия, «Не пришёл?», «Сегодня ждём»). Проверка: `npm run build`.
- [x] 4.2 `RequestCard`, `VisitForm`, `CancelForm`, `RequestHistory`; действия по статусу, фильтр «Ждём клиента», счётчик «Сегодня ждём», «Взяла: <имя>», «Не пришёл?». Проверка: vitest-тесты компонентов (действия по статусам, ошибки у полей, «Не пришёл?» по времени).
- [x] 4.3 `NewOrderPage`: точка визита подставляется как точка приёма. Проверка: vitest-тест `fromRequest`.
- [x] 4.4 Проверка вёрстки форм. Проверка: `tests/admin/layout.spec.ts` (`expectAligned` для форм визита и отказа, 1440 и 375 px).

## 5. Проверка целиком

- [x] 5.1 Интеграционный тест: заявка с сайта → «Взять в работу» → «Ждём клиента» → «Оформить заказ» (в истории три записи, в Telegram-заглушке сообщение правится на каждом шаге); отказ «Другое» без комментария даёт 400; «Вернуть в работу». Проверка: `./gradlew build` проходит целиком.
- [x] 5.2 Frontend: `npm run lint`, `npm run build`, `npx vitest run`, `npx playwright test` проходят.

## 6. Документы

- [x] 6.1 AGENTS.md: путь заявки (статусы, «Ждём клиента», отказ с причиной, история; черновика заказа нет, решение 11.12.2026), открытый вопрос «список причин отказа». `deploy/README.md`: шаг перед откатом (перевести `WAITING` в `IN_PROGRESS`). Проверка: в AGENTS.md есть раздел про обработку заявок.
