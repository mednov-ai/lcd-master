## 1. Заявка: кто взял

- [x] 1.1 Миграция `018-request-taken-by.yaml`: `repair_request.taken_by_name varchar(200)`, поле в `RepairRequest`, `takenBy` в `RequestNotice`, `takenByName` в `RequestView`. Проверка: `./gradlew :requests:test`, тест миграций на PostgreSQL проходит.
- [x] 1.2 `RepairRequests.take(requestId, staffName)` сохраняет имя вместе со сменой статуса, новый `RepairRequests.takenBy(requestId)`. Проверка: `RequestOrdersTest` (имя сохраняется, второй `take` → `false` и имя первого не меняется).

## 2. Привязка Telegram к учётной записи

- [x] 2.1 Переписать `017-tg-staff-post.yaml`: `tg_staff_link`, `tg_staff_link_code`, `tg_staff_post` (на получателя: `request_id` не уникален, `account_id`), индекс `tg_user_order(tracking_code)`; сущности и репозитории. Проверка: тест миграций, `ArchitectureTest` (UUID-ключи, без `autoIncrement`).
- [x] 2.2 `StaffLinks` (сервис `telegram`): выдать код (24 байта, SHA-256 в базе, 10 минут, новый заменяет старый), привязать по коду (одноразово, уникальность в обе стороны), отвязать свою или чужую, список привязанных. Константы — в `Metadata.Staff`. Проверка: unit-тест на MockK (истёкший, повторный, заменённый код; перепривязка Telegram к другой учётной записи).
- [x] 2.3 `CustomerChat`/`BotService`: `/start staff_<код>` привязывает и отвечает именем учётной записи или «Ссылка устарела»; клиентский `/start <код заказа>` работает как раньше. Тексты — в `messages.properties`. Проверка: `CustomerChatTest`/`BotServiceTest` по сценариям «Подключение» и «Старая или чужая ссылка».
- [x] 2.4 `StaffTelegramController`: пять методов из design.md с `@PreAuthorize` (`SELLER` для `/me`, `ADMIN` для `/staff`), без бота `available = false` и 409 на `link`. Строки в `RoleMatrixTest`. Проверка: `RoleMatrixTest` проходит, тест контроллера (мастер получает 403).

## 3. Рассылка и «Взял» по учётным записям

- [x] 3.1 `StaffRequests.created`: отправка каждому привязанному сотруднику, который есть в `StaffDirectory.byId` и имеет роль `SELLER` или `ADMIN`; `tg_staff_post` на получателя; 403 удаляет привязку. Проверка: `StaffRequestsTest` («Новая заявка», «Сотрудника отключили», «Никто не привязан», мастер не получает).
- [x] 3.2 `StaffRequests.changed`: правка сообщений у всех получателей, «Взял: <имя>» из `RequestNotice.takenBy`, без кнопки «Взял» у не новой заявки. Проверка: `StaffRequestsTest` («Взяли в админке», «Взял первым» у второго получателя).
- [x] 3.3 `BotService.callback`: только из личного чата; привязка → `StaffDirectory.byId` → роль → `take(requestId, имя учётной записи)`; ответы «Заявка ваша», «Уже взял <имя>», «Нет прав». Проверка: `BotServiceTest` («Взял первым», «Двое нажали одновременно», «Права отозваны», нажатие без привязки).
- [x] 3.4 Убрать группу: `staffChatId`, `LCD_TELEGRAM_STAFF_CHAT_ID` в `application.yaml` и `lcd.env.example`, `/chatid`, ответы в группах. Проверка: `grep -rn "staffChatId\|STAFF_CHAT_ID\|chatid" backend deploy` пусто, `BotServiceTest` — бот молчит в группе.

## 4. Админка

- [x] 4.1 Обновить `openapi.json` и `schema.d.ts` (`/api/v1/admin/telegram/**`, `takenByName`). Проверка: `npm run build` проходит.
- [x] 4.2 `src/admin/security/TelegramLink.tsx` на «Безопасности»: статус, «Подключить Telegram» с QR-кодом, ссылкой и сроком, опрос статуса раз в 3 с, «Отвязать»; только продавцу и администратору, без бота блока нет. Проверка: vitest-тест компонента (состояния: нет бота, не подключён, ссылка выдана, подключён).
- [x] 4.3 `StaffPage.tsx`: отметка «Telegram» и «Отвязать Telegram» для администратора; `RequestsPage.tsx`: «Взял: <имя>». Проверка: vitest-тесты страниц, `tests/admin/layout.spec.ts` (`expectAligned` на «Безопасности», 1440 и 375 px).

## 5. Проверка целиком

- [x] 5.1 `TelegramIntegrationTest` с заглушкой Bot API:
  - сотрудник получает ссылку в API и привязывается через `/start staff_<код>`;
  - заявка с сайта приходит двум привязанным продавцам и не приходит мастеру и отключённому;
  - «Взял» первого — у второго сообщение правится, в админке «Взял: <имя>»;
  - после снятия роли «Взял» отклоняется.

  Проверка: `./gradlew build` проходит целиком (detekt, тест русских букв, `RoleMatrixTest`).
- [x] 5.2 Frontend: `npm run lint`, `npm run build`, `npx vitest run`, `npx playwright test` проходят.

## 6. Документы

- [x] 6.1 AGENTS.md: в разделе Telegram группа заменена привязкой сотрудников (решение 11.12.2026), API привязки, права при каждой отправке. `deploy/README.md`: без группы, шаг «сотрудники подключают Telegram в „Безопасности“», удалить `LCD_TELEGRAM_STAFF_CHAT_ID`. Проверка: в AGENTS.md и README нет `STAFF_CHAT_ID` и `/chatid`.
