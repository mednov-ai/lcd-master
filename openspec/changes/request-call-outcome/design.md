## Context

Мотивация — в proposal.md. Это изменение строится поверх `telegram-bots-without-mini-app` и `link-staff-telegram`. После них:
- у заявки есть `taken_by_name`;
- `RepairRequests.take(requestId, staffName)` вызывается из Telegram;
- события `RepairRequestCreated` и `RepairRequestStatusChanged` несут `RequestNotice`, и сообщения сотрудникам правятся по каждому событию.

Сейчас статус меняется одним `PATCH /api/v1/admin/requests/{id}` с любым значением enum, без проверки переходов. Точки (`shop_point`) живут в модуле `orders`, и `requests` о них не знает.

## Goals / Non-Goals

**Goals:**
- итог звонка хранится в заявке: визит, отказ с причиной, история;
- переходы статусов проверяет сервер, каждое действие — отдельный метод;
- модули связаны только через `common`.

**Non-Goals:**
- черновики заказов в модуле `orders`: заказ по-прежнему оформляется при приёме устройства;
- напоминания сотрудникам и клиентам о визите (в Telegram или по SMS);
- запись клиента на время с сайта, расписание и загрузка точек;
- отчёты по причинам отказов (данные копятся, отчёт — отдельным изменением).

## Decisions

### 1. Заявка вместо черновика заказа
Заказ сразу получает номер, ссылку отслеживания и квитанцию, а это имеет смысл, только когда устройство принято. Черновик заказа потребовал бы статус вне цепочки ремонта и исключений в отслеживании, квитанции и сообщениях клиенту. Итог звонка — это свойство заявки, поэтому храним его там.

### 2. Статусы и переходы
`RequestStatus`: `NEW`, `IN_PROGRESS`, `WAITING` (новый), `DONE`, `CANCELLED`. Имя `CANCELLED` в базе не меняем, в интерфейсе это «Отказ». Допустимые переходы — метод `RequestStatus.next()`, по образцу `OrderStatus.next()`:

| Из | В |
|---|---|
| NEW | IN_PROGRESS, WAITING, CANCELLED |
| IN_PROGRESS | WAITING, CANCELLED |
| WAITING | WAITING (перенос), CANCELLED |
| CANCELLED | IN_PROGRESS |
| DONE | — (только `linkOrder`) |

`linkOrder` принимает `NEW`, `IN_PROGRESS` и `WAITING`. Если заявка уже `DONE` или `CANCELLED`, это ошибка `requests.request.closed` у поля `requestId`: сейчас проверяется только наличие заказа.

### 3. Поля заявки (миграция `019-request-outcome.yaml`)
К `repair_request` добавляются:
- `visit_at timestamptz`, `visit_point_id uuid`, `visit_point_name varchar(200)` — снимок названия, чтобы список и Telegram не ходили в `orders`;
- `cancel_reason varchar(32)` — enum `CancelReason`: `NO_ANSWER`, `TOO_EXPENSIVE`, `CHANGED_MIND`, `SPAM`, `OTHER`;
- `cancel_comment varchar(500)`.

Визит очищается при отказе, а при «Вернуть в работу» очищаются причина и комментарий. Индекс `(status, visit_at)` нужен для фильтра «Ждём клиента» и счётчика визитов на сегодня.

Таблица `request_event`:
- `uuid` (v7);
- `request_id` с индексом, внешний ключ на `repair_request` (тот же модуль);
- `kind varchar(16)` — `NOTE` или `STATUS`;
- `status varchar(16)` — для записей `STATUS`;
- `text varchar(500)` — заметка, или итог визита и отказа одной строкой, собранной сервисом;
- `author_name varchar(200)`;
- `via varchar(16)` — `ADMIN` или `TELEGRAM`;
- `created_at`.

Текст записи о статусе собирается из `messages.properties` в момент записи. Записи только добавляются.

### 4. Точка визита: `common.ServicePoints`
Интерфейс в `common`: `ServicePoints.name(pointId: UUID): String?`. Его реализует `orders` (`PointService`): возвращает название точки или `null`, если точки нет. `requests` проверяет точку и сохраняет снимок названия. Список точек для формы frontend уже берёт из `GET /api/v1/admin/orders/points`.

### 5. API (`AdminRequestController`, правило `SELLER`)
| Метод | Тело | Действие |
|---|---|---|
| `POST /{id}/take` | `{ version }` | → IN_PROGRESS, `taken_by_name` |
| `POST /{id}/visit` | `{ version, visitAt, pointId }` | → WAITING или перенос |
| `POST /{id}/cancel` | `{ version, reason, comment }` | → CANCELLED |
| `POST /{id}/reopen` | `{ version }` | CANCELLED → IN_PROGRESS |
| `GET /{id}/events` | — | история, новые сверху |
| `POST /{id}/notes` | `{ text }` | заметка |

`PATCH /{id}` удаляется. `GET /admin/requests` возвращает `visitsToday` (число заявок WAITING с визитом сегодня по Москве), а при `status=WAITING` сортирует по `visit_at`. «Не пришёл?» считает frontend: `visitAt < now`.

Проверки на DTO (`@NotNull`, `@Size(max = 500)` у текста и комментария). В сервисе остаются:
- переход статуса (`requests.request.transition`);
- окно времени визита (`requests.visit.past`, `requests.visit.far`, `Metadata.Limits.VISIT_DAYS_MAX = 60`);
- существование точки;
- комментарий для `OTHER` (`requests.cancel.comment-required`);
- версия заявки (`stale`).

Автор — `StaffDirectory.byUsername(principal).fullName`. Строки — в `RoleMatrixTest`.

### 6. Telegram
`RequestNotice` получает поля `visitAt`, `visitPointName`, `cancelReason` и `orderNumber`. `orderNumber` нужен, чтобы показать «Оформлен заказ <номер>»: `linkOrder` получает номер вместе с id. `BotTexts.request` выбирает строку итога по статусу. `RepairRequests.take(requestId, staffName)` пишет запись истории с `via = TELEGRAM`. Причины отказа в сообщении — тексты из `messages.properties`, общие с админкой.

### 7. Frontend
- `RequestsPage.tsx` разбить: `RequestCard.tsx` (строка и действия), `VisitForm.tsx`, `CancelForm.tsx`, `RequestHistory.tsx` (раскрывается по «История»). Лимит ESLint — 300 строк на файл.
- Действия по статусу:
  - «Взять в работу» — только у новой;
  - «Ждём клиента» / «Перенести визит»;
  - «Оформить заказ»;
  - «Отказ»;
  - «Вернуть в работу» — у отказа.
- Формы — `.field` и `.adm-row`. Дата и время — `<input type="datetime-local">`, по умолчанию завтра в 12:00. Точка — список из `/orders/points`.
- Фильтр статуса получает «Ждём клиента». Над списком — «Сегодня ждём: N». «Не пришёл?» — метка `adm-chip` в цвете роли `--accent-main`.
- `NewOrderPage.fromRequest` подставляет `visitPointId` как точку приёма.

## Risks / Trade-offs

- [Список причин отказа придуман без заказчика] → enum легко расширить. Тексты — в `messages.properties`. Вопрос записывается в открытые вопросы AGENTS.md.
- [Время визита в часовом поясе браузера] → сервер получает `Instant`, frontend переводит из локального времени. Сотрудники в Москве, «сегодня» на сервере считается по `Europe/Moscow` (`CommonMetadata.Defaults.ZONE`).
- [Удаление `PATCH /{id}`] → им пользуется только наша админка. Frontend и API меняются в одном релизе.
- [Записи истории со снимком текста] → если поменять текст в `messages.properties`, старые записи не изменятся. Для журнала это нормально.

## Migration Plan

1. Выкладка после `link-staff-telegram` (миграции `017`, `018`). `019` добавляет колонки (все nullable) и таблицу, данные не переносятся.
2. Старые `CANCELLED` без причины показываются как «Отказ», `IN_PROGRESS` без `taken_by_name` — без имени.
3. Откат: `deploy/publish.sh rollback`. Старая версия не знает статус `WAITING`: перед откатом перевести такие заявки в `IN_PROGRESS` (`update repair_request set status = 'IN_PROGRESS' where status = 'WAITING'`, вручную на сервере, это в README).
