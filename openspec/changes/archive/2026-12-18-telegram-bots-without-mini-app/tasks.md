## 1. Удаление мини-приложения

- [x] 1.1 Frontend: удалить `src/tg/`, маршрут `tg/*` в `router.tsx`, ключи `tg.*` в `ru.json`, `tests/tg.spec.ts` и упоминания `/tg` в `tests/parts.spec.ts`. Проверка: `npm run build` и `npm test` проходят, `grep -rn "src/tg\|TgApp" frontend/src frontend/tests` пусто.
- [x] 1.2 Backend: удалить `InitDataVerifier`, `TelegramAuthFilter`, `TgMeController`, `TgMe`, `ClientOrderController`, `TelegramRequestController`, `Metadata.InitData`, роль `TG_CLIENT` (`common.Metadata.Access`), `/api/v1/tg/**` в `SecurityConfiguration`, строки в `RoleMatrixTest`, тест `InitDataVerifierTest`. `RequestSource.TELEGRAM` оставить. Проверка: `./gradlew build` проходит, запрос `GET /api/v1/tg/orders` в `TelegramIntegrationTest` отдаёт 401/404.
- [x] 1.3 `WebhookRegistration`: вместо кнопки мини-приложения ставить стандартную (`setChatMenuButton` с `type: default`), `allowed_updates` = `message`, `callback_query`. Проверка: `BotApiTest` проверяет тела запросов `setWebhook` и `setChatMenuButton`.
- [x] 1.4 Перегенерировать `frontend/src/api/schema.d.ts` по новому OpenAPI. Проверка: в файле нет путей `/api/v1/tg/`, `npm run build` проходит.

## 2. Контракты и события

- [x] 2.1 В модуле `dto`: `OrderCard`, события `OrderStatusChanged`, `RepairRequestCreated`, `RepairRequestStatusChanged`. В `common`: интерфейс `CustomerOrders` (`byCode`, `forCustomer`), метод `RepairRequests.take(requestId)`, `TelegramCustomers` без методов для `orders`. Проверка: `./gradlew compileKotlin`, `ArchitectureTest` проходит.
- [x] 2.2 `orders`: `ClientOrderService` реализует `CustomerOrders` (незавершённые сверху, без истёкших, `CLIENT_ORDERS_MAX = 10`). Проверка: unit-тест на MockK (порядок, истёкшие, повторы по телефону и коду).
- [x] 2.3 `orders`: публиковать `OrderStatusChanged` при создании заказа, в `OrderStatusService.move` (в том числе при автопереходе в «Ждём согласования») и при выдаче. Проверка: unit-тесты `OrderStatusService`, `OrderWorkService`, `OrderIssueService` проверяют событие и его поля.
- [x] 2.4 `requests`: публиковать `RepairRequestCreated` после сохранения (не для honeypot), `RepairRequestStatusChanged` в `changeStatus` и `linkOrder`. Реализовать `take(requestId)`: `NEW` → `IN_PROGRESS` с проверкой версии, `false`, если заявка уже не новая. Проверка: unit-тесты `RequestService` (события, honeypot без события, повторный `take` → `false`).

## 3. Клиентский бот

- [x] 3.1 `BotApi`: `sendMessage` с клавиатурой и inline-кнопками, `editMessageText`, `answerCallbackQuery`; ответ 403 возвращается отдельно, чтобы очистить `chat_id`. Проверка: `BotApiTest` на заглушке HTTP (тела запросов, 403, в журнале нет токена и текста).
- [x] 3.2 `BotService`: `/start`, `/start <код>` (22 символа base64url → `rememberCode` и карточка через `CustomerOrders.byCode`), кнопки «Мои заказы», «Поделиться номером» / «Отвязать номер», свой и чужой контакт, подсказка с телефонами. Тексты — в `messages.properties`, ключи — в `Metadata.Texts`. Проверка: `BotServiceTest` на MockK по сценариям спецификации `telegram-bot` («Первый запуск», «QR-код Telegram с квитанции», «Чужой или старый код», «Поделился номером», «Чужой контакт», «Есть заказы», «Нет заказов»).
- [x] 3.3 Подписчики заказа: методы `TgUserRepository` по телефону и `TgUserOrderRepository` по коду с `@EntityGraph`, без повторов. Проверка: интеграционный тест репозиториев на Testcontainers.
- [x] 3.4 `OrderNotifier` в `telegram`: `@TransactionalEventListener(AFTER_COMMIT)` + `@Async` на своём пуле, тексты по статусам из `Metadata.Notify` (принят, ждём согласования с суммой и телефоном, готов с адресом, ремонт не делаем, выдан), остальные статусы молча пропускаются; 403 очищает `chat_id`. Проверка: unit-тест на MockK («Заказ готов», «Сумма выросла», «Промежуточный статус», формат «от 2 500 ₽»).

## 4. Группа сотрудников

- [x] 4.1 Настройка `lcd.telegram.staff-chat-id` (`LCD_TELEGRAM_STAFF_CHAT_ID`) в `TelegramProperties`, `application.yaml`, `deploy/lcd.env.example`. Ответ на `/chatid` в групповых чатах, другие сообщения из групп без ответа. Проверка: `TelegramConfigurationTest`, `BotServiceTest` (`/chatid` в группе, тишина на прочее).
- [x] 4.2 Миграция `017-tg-staff-post.yaml`: таблица `tg_staff_post` (`uuid`, `request_id` уникальный, `chat_id`, `message_id`, `taken_by`, `created_at`), сущность и репозиторий. Проверка: тест миграций на PostgreSQL, `ArchitectureTest` (UUID-ключ, без `autoIncrement`).
- [x] 4.3 `StaffRequestNotifier`: по `RepairRequestCreated` отправить в группу модель, услуги с ценами и «от», сумму, имя, телефон, комментарий, время, кнопки «Взял» (`take:<uuid>`) и «Открыть в админке», сохранить `tg_staff_post`; без группы ничего не делать. Проверка: unit-тест («Новая заявка», «Группа не задана», текст без лишних полей).
- [x] 4.4 Обработка `callback_query` в `WebhookController`/`BotService`: только из группы сотрудников, `RepairRequests.take`, победителю — правка сообщения «Взял: <имя>», проигравшему — `answerCallbackQuery` «Уже взял <имя>». По `RepairRequestStatusChanged` править сообщение (статус, без «Взял»). Проверка: unit-тесты («Взял первым», «Двое нажали одновременно», «Взяли в админке», нажатие из чужого чата отклонено).

## 5. Ссылки на бота

- [x] 5.1 `TrackPage.tsx` и `ReceiptPage.tsx`: `t.me/<бот>?start=<код>` вместо `startapp=`. Проверка: `TrackOrder.test.tsx` и тест квитанции ждут `start=`, `npm test` проходит.

## 6. Проверка целиком

- [x] 6.1 `TelegramIntegrationTest` (Spring + PostgreSQL + заглушка Bot API): заявка с сайта → сообщение в группе → «Взял» → заявка «В работе»; заказ → «Готов» → сообщение подписчику по телефону; без токена заявка и смена статуса работают без обращений к Telegram; в журнале нет телефона и имени. Проверка: `./gradlew build` проходит целиком (detekt, тест русских букв, `RoleMatrixTest`).
- [x] 6.2 Frontend целиком: `npm run lint`, `npm run build`, `npx playwright test` проходят.

## 7. Документы и выкладка

- [x] 7.1 AGENTS.md: раздел «Заказы на ремонт и Telegram» — мини-приложение удалено (решение 11.12.2026), четыре ленивые части → три, бот в чате, уведомления, группа сотрудников, `LCD_TELEGRAM_STAFF_CHAT_ID`, `/chatid`; убрать «уведомления о статусе» из «Пока не делаем»; открытые вопросы о согласии на передачу данных в Telegram. Проверка: в AGENTS.md нет `X-Telegram-Init-Data` и `/tg` как действующей части.
- [x] 7.2 `deploy/README.md`: как добавить бота в группу, узнать id через `/chatid`, убрать уволенного сотрудника из группы; `telegram-webhook.sh register` после выкладки. Проверка: шаги в README совпадают с Migration Plan в design.md.
