## 1. Данные и миграция

- [x] 1.1 Добавить `ContactChannel { PHONE, WHATSAPP, TELEGRAM }` в модуль `dto` и поле `contactChannel` в `RequestDraft`. Проверка: модули собираются (`./gradlew compileKotlin`).
- [x] 1.2 Написать миграцию `021-request-contact.yaml`:
  - колонки `repair_request`: `contact_channel`, `taken_by_id`, `first_response_*`, `last_contact_at`, `last_contact_channel`; индекс `(status, created_at)` уже был (`ix_request_status_created`, 004), добавлен `ix_request_first_response`;
  - `request_event.channel`;
  - колонки `repair_order`: `contact_channel`, `last_contact_at`;
  - `order_event.channel`;
  - таблица `message_template` (ключ `uuid`); четыре текста по умолчанию — отдельной миграцией `022-message-templates.yaml`, чтобы их можно было поправить до выкладки.
  
  Проверка: тест миграции на Testcontainers видит колонки, индекс и четыре шаблона; `ArchitectureTest` проходит (нет `autoIncrement` и последовательностей).
- [ ] 1.3 Черновики четырёх текстов шаблонов по умолчанию показать пользователю и вписать в миграцию после согласования. Проверка: пользователь ответил «да» на тексты.
- [x] 1.4 Добавить поля в сущности:
  - `RepairRequest`, `RequestEvent` (`CONTACT`, `CREATED`, `channel`);
  - `RepairOrder`, `OrderEvent` (`CONTACT`, `channel`);
  - `RequestSource` (`CALL`, `MESSAGE`, `WALK_IN`).
  
  Проверка: `./gradlew :app:test --tests '*Migration*'` и проверка схемы Hibernate (`validate`) проходят.
- [x] 1.5 Константы в `Metadata.kt` модулей `requests` и `orders`:
  - `Response.NORM_MINUTES`;
  - `Reminders.*`;
  - `Templates.TOKENS` и пределы;
  - коды ошибок и тексты в `messages.properties`.
  
  Проверка: тест «коды только в `Metadata.kt` и у каждого есть текст» проходит.

## 2. Первый ответ и взятие (backend)

- [x] 2.1 `RequestResponses.mark(request, member, channel?)` ставит первый ответ только один раз. Проверка: unit-тест MockK — второй вызов ничего не меняет.
- [x] 2.2 Вызвать `mark` и заполнять `taken_by_id` в `take`, `visit`, `cancel`, `linkOrder`. Проверка: unit-тесты `RequestActions` на каждое действие.
- [x] 2.3 Изменить контракт `RepairRequests.take(requestId, staffId, staffName)` и вызов в `telegram/StaffRequests`. Проверка: тесты telegram и requests проходят, «Взял» в Telegram ставит первый ответ без способа связи.
- [x] 2.4 `RequestContacts.contact(id, channel, username)` (без версии страницы: гонку решает версия строки и один повтор):
  - у «Новой» заявки — взятие;
  - иначе только контакт;
  - конфликт версии не роняет запрос;
  - история `CONTACT`, `last_contact_at`.
  
  Проверка: unit-тесты «первым написал», «одновременно», «чужая заявка».
- [x] 2.5 Методы `POST /api/v1/admin/requests/{id}/contact` и `/contact-channel` (`SELLER`, `@Valid`, версия у способа связи). Строки в `RoleMatrixTest`. Проверка: `RoleMatrixTest` и тест контроллера проходят.
- [x] 2.6 Отдавать в `RequestView` новые поля: `contactChannel`, `takenByName`, способ последнего контакта, `firstResponseAt`. Проверка: тест сервиса списка.

## 3. Заказ: способ связи и контакт (backend)

- [x] 3.1 Заказ из заявки копирует `contactChannel` из `RequestDraft`. Проверка: тест «заказ из заявки» видит способ.
- [x] 3.2 Методы `POST /api/v1/admin/orders/{id}/contact` (`STAFF`, история `CONTACT`, `last_contact_at`, версия не растёт) и `/contact-channel` (`STAFF`, с версией). Отдавать `contactChannel` в карточке заказа. Строки в `RoleMatrixTest`. Проверка: unit-тесты сервиса и `RoleMatrixTest`.

## 4. Ручная заявка (backend)

- [x] 4.1 `ManualRequestForm` с аннотациями: источник обязателен, телефон, имя, `modelId` или `modelName`, способ связи, комментарий до 1000 символов. Проверка: тест проверок DTO.
- [x] 4.2 `POST /api/v1/admin/requests` (`SELLER`):
  - заявка «В работе», взята создателем, первый ответ — момент создания;
  - история `CREATED`;
  - `RepairRequestCreated` не публикуется.
  
  Строка в `RoleMatrixTest`. Проверка: unit-тест (событие не опубликовано, модель из каталога и «как есть») и тест на отказ мастеру.

## 5. Виджеты, напоминания, отчёт (backend)

- [x] 5.1 `GET /api/v1/admin/requests/waiting` (`SELLER`) → `{ count, oldestCreatedAt, normMinutes, now }`. Проверка: репозиторный тест на Testcontainers.
- [x] 5.2 JPQL-запросы групп «Не пришёл», «В работе без контакта», «Отказ „дорого“» и `GET /api/v1/admin/requests/reminders` (`SELLER`). Проверка: репозиторный тест на Testcontainers — граничные случаи порогов и «после контакта ушла».
- [x] 5.3 JPQL-запросы «Готов, не выдан» и «Ждём согласования», `GET /api/v1/admin/orders/reminders` (`SELLER`). Проверка: репозиторный тест на Testcontainers.
- [x] 5.4 `ResponseSpeedReport`:
  - медиана, доля в норму, без ответа;
  - по сотрудникам (id первого ответа);
  - «дольше нормы» до 50 строк;
  - ручные заявки не входят в медиану.
  
  Проверка: unit-тесты на чётное и нечётное число заявок, пустой период, ручные заявки.
- [x] 5.5 `GET /api/v1/admin/requests/response-speed?period=DAY|WEEK|MONTH` (`ADMIN`) с JPQL-проекцией. День — по Москве. Строка в `RoleMatrixTest`. Проверка: репозиторный тест и отказ продавцу.

## 6. Шаблоны сообщений (backend)

- [x] 6.1 Сущность и репозиторий `MessageTemplate`. `GET /api/v1/admin/message-templates` (`STAFF`), `PUT /{kind}` (`ADMIN`, `{ body, version }`): проверка пустоты, длины и неизвестных подстановок, конфликт версии. Строки в `RoleMatrixTest`. Проверка: unit-тесты сервиса и `RoleMatrixTest`.
- [x] 6.2 Обновить типы API фронтенда (`openapi-typescript`) и `detekt` без новых замечаний. Проверка: `./gradlew check` проходит, типы сгенерированы.

## 7. Кнопки связи и текст (frontend)

- [x] 7.1 `admin/contact/contactLinks.ts` (`tel:`, `wa.me/…?text=`, `t.me/+…?text=` из `+7XXXXXXXXXX`) и `template.ts`: подстановки, убрать пустые вместе с разделителями, `formatPrice`, адрес точки. Проверка: Vitest на ссылки, экранирование текста и пустые подстановки.
- [x] 7.2 `ContactButtons` (выделен удобный способ) и `MessageSheet` (текст правится, «Открыть …» — ссылка `<a>` с копированием в буфер в обработчике, «Только скопировать текст»). Запрос `/contact` уходит через `fetch` с `keepalive` при первом нажатии. Проверка: Vitest — порядок «буфер → переход» без `await`, ошибка буфера показывает плашку.
- [x] 7.3 Кнопки и `ChannelPicker` в списке заявок и `RequestCard`. Подпись «Взял <имя> · <способ>». Обновление списка после возврата на вкладку. Проверка: Playwright `requests.spec.ts` на 375 и 1440 px — нажатие «WhatsApp» берёт новую заявку, ссылка `wa.me` с текстом, в запросе нет телефона.
- [x] 7.4 Кнопки, выбор шаблона по статусу и `ChannelPicker` у клиента в `OrderPage`. Проверка: Playwright `orders.spec.ts` — заказ «Готов» предлагает «Готов, можно забирать», контакт попадает в историю.

## 8. Экраны заявок (frontend)

- [x] 8.1 `WaitingWidget`: опрос раз в 30 с, пока вкладка видна, таймер от `now` сервера, красный дольше нормы, нажатие открывает «Новые». Проверка: Vitest с поддельными часами и Playwright со сменой ответа.
- [x] 8.2 `RemindersWidget` и `RemindersPage` (`requests/reminders`): две группы запросов одним списком, кнопки связи в строке, переход к заявке или заказу. Проверка: Playwright на 375 и 1440 px.
- [x] 8.3 `NewRequestPage` (`requests/new`, кнопка «+»): «Откуда», `PhoneField`, имя, `ModelPicker` с «Нет в списке — записать как есть», способ связи, «Что случилось», ошибки у полей и плашкой. Проверка: Playwright — создание по звонку и с моделью как есть.

## 9. Скорость ответа и шаблоны (frontend)

- [x] 9.1 `admin/speed/SpeedPage.tsx` (`speed`, `ADMIN` в `SECTIONS`): «День / Неделя / Месяц», итог, по сотрудникам, «Дольше нормы» со ссылками. Виджет администратора над списком заявок (неделя). Проверка: Playwright на 375 и 1440 px; у продавца пункта меню нет.
- [x] 9.2 `admin/templates/TemplatesPage.tsx` (`templates`, `ADMIN`): четыре шаблона, подстановки по-русски по словарю `ru.json` и обратно в `{name}`…, кнопки вставки подстановок, сохранение с версией. Проверка: Vitest на перевод подстановок туда и обратно, Playwright — сохранение и ошибка неизвестной подстановки.
- [x] 9.3 Тексты интерфейса в `ru.json`, `npm run lint` и `npm run build` без ошибок. `tests/admin/layout.spec.ts` (`expectAligned`) для новых форм на 1440 и 375 px. Проверка: команды и тесты проходят.

## 10. Проверка, документы, выкладка

- [x] 10.1 Полная проверка: `./gradlew check` в `backend`, `npm run build`, Vitest и Playwright в `frontend`. Проверка: всё зелёное.
- [ ] 10.2 Записать в `AGENTS.md` итоговые решения: API, поля, правило первого ответа, шаблоны, где разделы админки; убрать пометку «(план)». Проверка: раздел обновлён, коммит запушен.
- [ ] 10.3 Выложить на стенд по `deploy/README.md` (с `pg_dump`) после согласия пользователя. Прогнать `playwright.stand.config.ts`, написать отчёт в `deploy/reports/`. Проверка: стенд отвечает, тесты стенда зелёные.
- [ ] 10.4 Попросить пользователя проверить кнопки WhatsApp и Telegram на iPhone и Android в браузере и с экрана «Домой». Если `wa.me` с экрана «Домой» открывается не в приложении — заменить ссылку для этого режима в `contactLinks.ts`. Проверка: итог пользователя.
