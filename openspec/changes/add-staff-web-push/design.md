## Context

Мотивация — в proposal.md. Что уже есть в коде (изменения `telegram-bots-without-mini-app`, `link-staff-telegram`, `request-call-outcome`, на 15.12.2026 не закоммичены):

- `requests` после сохранения заявки публикует `RepairRequestCreated` с `RequestNotice` (модуль `dto`); `telegram` слушает его после коммита (`@TransactionalEventListener` + `@Async("telegramExecutor")`).
- `StaffDirectory` в `common`: `byId` и `byUsername` возвращают только включённых сотрудников с ролями.
- `PasskeyNames` в `identity` строит название устройства из `User-Agent` («Mac · Safari»), `User-Agent` в журналы не пишется.
- Frontend — одно SPA: сайт, отслеживание и админка под `import.meta.env.BASE_URL` (на стенде `/lcd/`). Service worker и манифеста нет. Nginx отдаёт `/lcd/` с `Cache-Control: no-cache`, `/lcd/assets/` — с кэшем на год.

## Goals / Non-Goals

**Goals:**
- доставка без сторонних библиотек и без мессенджеров: только стандарт Web Push (RFC 8030, шифрование RFC 8291, VAPID RFC 8292);
- служба доставки не видит содержимое уведомления;
- права решает учётная запись при каждой отправке, как у Telegram;
- путь `/lcd` нигде не пишется: манифест и service worker работают от базового пути сборки.

**Non-Goals:**
- уведомления клиентам, мастерам о заказах, о смене статуса заявки и напоминания о визите;
- настройка «какие заявки присылать», тихие часы;
- офлайн-режим админки: service worker только принимает уведомления и ничего не кэширует.

## Decisions

### Шифрование и VAPID — своими средствами JDK
Нужны ECDH на P-256, HKDF-SHA-256, AES-128-GCM и подпись ES256 — всё это есть в JDK 25 (`KeyAgreement "ECDH"`, `Mac "HmacSHA256"`, `Cipher "AES/GCM/NoPadding"`, `Signature "SHA256withECDSAinP1363Format"` — сразу 64 байта r‖s, без перевода из DER). Отправка — `HttpClient`, как у бота Telegram.
- Класс `WebPushCrypto` шифрует по RFC 8291 (`Content-Encoding: aes128gcm`, одна запись, заголовок с солью 16 байт, `rs` 4096, открытый ключ отправителя 65 байт). Проверка — тестовый пример из приложения A RFC 8291 с фиксированными солью и ключом.
- `VapidSigner` выпускает JWT (`aud` — схема и хост адреса подписки, `exp` — 12 ч, `sub` — `LCD_PUSH_SUBJECT`), заголовок `Authorization: vapid t=<jwt>, k=<открытый ключ>`. JWT кэшируется на хост до истечения половины срока.
- Альтернатива — библиотека `nl.martijndwars:web-push`: тянет BouncyCastle и давно не обновляется. Отклонена: кода своего немного, а тестовые примеры RFC дают проверку.

### Модуль `push`
Новый модуль Gradle `push` (зависит от `common` и `dto`), раскладка как у остальных: `entity`, `repo`, `service`, `controller`, `dto`, `config`, свой `Metadata.kt`.
- `PushSubscription`: `id` (UUID v7), `account_id`, `endpoint` (до 1000 символов, уникален), `p256dh`, `auth`, `device_name`, `created_at`, `last_sent_at`. Миграция `020-push-subscription.yaml`, индекс по `account_id`.
- `PushDevices` — включить (по `endpoint`: новая строка или перенос к текущей учётной записи с новыми ключами), список своих, удалить своё, не больше 10 устройств на учётную запись (самое старое удаляется).
- `RequestPushes` — слушатель `RepairRequestCreated` после коммита в своём исполнителе `pushExecutor` (2 потока). Для каждой подписки: `StaffDirectory.byId`, нет учётной записи или нет роли `SELLER`/`ADMIN` — пропуск (строку не удаляем: роль могут вернуть).
- `PushSender` — шифрует, подписывает и отправляет: `TTL` 24 ч, `Urgency: high`, `Topic` не задаём. Ответ 201 — успех, `last_sent_at`; 404 и 410 — подписка удаляется; остальное — строка в журнал с кодом ответа и id подписки (без адреса), повторов нет. Таймаут — 10 с.
- Без ключей бины модуля работают в режиме «выключено»: статус `available = false`, включение — 409 `push.off`.
- Отклонено: отправлять из `telegram` или общего модуля «каналы» — каналы не должны знать друг о друге (AGENTS.md).

### Содержимое уведомления
JSON внутри шифра: `{"title": "Новая заявка", "body": "iPhone 13, Анна", "path": "requests?status=NEW", "tag": "<id заявки>"}`. Тексты — из `messages.properties` на сервере, поэтому в service worker нет русских строк. Телефон и комментарий не передаются: уведомление видно на заблокированном экране. `tag` — id заявки, чтобы повторная доставка не дублировала уведомление.

### Адрес подписки — только у служб доставки
Защита от SSRF: адрес должен быть `https`, без порта, хост — `fcm.googleapis.com`, `*.push.apple.com`, `updates.push.services.mozilla.com`, `*.notify.windows.com`. Список — в `Metadata.Push.HOSTS` (по умолчанию для `lcd.push.hosts`). Иначе ошибка у поля `endpoint` (`push.endpoint.invalid`). Интеграционный тест подменяет `lcd.push.hosts` на `127.0.0.1` и включает `lcd.push.plain-http`: так локальный `HttpServer` играет службу доставки; на сервере эти настройки не задаются. Адрес подписки не пишется в журналы и не отдаётся в API.

### API
Все методы — `Access.SELLER` (продавец или администратор), строки в `RoleMatrixTest`:
- `GET /api/v1/admin/push` → `PushStatus { available, publicKey, devices: [{ id, name, createdAt }] }`;
- `POST /api/v1/admin/push/devices` с телом как `PushSubscription.toJSON()` браузера (`endpoint`, `keys.p256dh`, `keys.auth`, проверки на DTO) → `PushDevice` (201); название — из `User-Agent`;
- `DELETE /api/v1/admin/push/devices/{id}` — только своё, чужое — 404;
- `POST /api/v1/admin/push/test` — проверочное уведомление на свои устройства, ответ — сколько отправлено.

### Название устройства
Разбор `User-Agent` («Mac · Safari», «iPhone · Safari», «Android · Chrome») переезжает из `PasskeyNames` в `common` (`DeviceNames`), `identity` и `push` пользуются им. Поведение названий ключей доступа не меняется (тест `PasskeyNamesTest` остаётся).

### Frontend: service worker и манифест
- `public/admin-sw.js` — обычный JS без сборки: `push` показывает уведомление (`title`, `body`, `tag`, значок), `notificationclick` фокусирует открытую вкладку админки или открывает `registration.scope + path`. Регистрация — `new URL('admin-sw.js', BASE_URL)` с `scope` = `BASE_URL + 'admin/'`, только в части админки.
- `public/admin.webmanifest` — `name` «LCD Master — админка», `start_url` и `scope` = `admin/` (относительно адреса манифеста, путь `/lcd` не пишется), `display: standalone`, значки эмблемы 192 и 512 px и `apple-touch-icon` 180 px из `sketches/logo/lcd-master-full-flat.svg`. Ссылку на манифест и мета-теги для iOS добавляет часть админки при загрузке, чтобы сайт на экране «Домой» не открывал админку.
- `PushBlock` в «Безопасности»: состояния — нет поддержки, Safari на iOS не с экрана «Домой» (`navigator.standalone !== true`) — подсказка, запрещено, выключено, включено. Id своего устройства хранится в `localStorage`; если ключ сервера сменился (`applicationServerKey` подписки ≠ `publicKey`), админка тихо переподписывается при открытии.
- Отклонено: отдельная страница `admin.html` с собственным манифестом — второй вход сборки ради одной ссылки. Вернёмся к нему, если iOS не подхватит манифест, добавленный скриптом (проверка на устройстве — в задачах).

### Ключи и настройки
`LCD_PUSH_VAPID_PUBLIC_KEY` (65 байт, base64url), `LCD_PUSH_VAPID_PRIVATE_KEY` (32 байта, base64url), `LCD_PUSH_SUBJECT` (`mailto:` или адрес сайта), необязательный `LCD_PUSH_PROXY` (`host:port`), как у Telegram. Ключи создаёт команда `java -jar lcd.jar --lcd.push-generate-keys`: `main` печатает две строки для `lcd.env` и выходит до запуска Spring, база не нужна, ничего не сохраняется.

## Risks / Trade-offs

- [С сервера не открываются адреса служб доставки, как было с `api.telegram.org`] → проверка `curl` с сервера до выкладки; для этого заранее есть `LCD_PUSH_PROXY`.
- [iOS доставляет уведомления только приложению с экрана «Домой», а если сотрудник удалит его, подписка пропадёт] → подсказка в блоке; служба отвечает 410, устройство удаляется из списка.
- [Браузер может не показать уведомление, если вкладка не открыта: Chrome на Android в режиме экономии] → «Проверить» показывает, доходит ли; Telegram остаётся запасным каналом.
- [Смена ключей VAPID обнуляет все подписки] → ключи не меняем без причины; админка переподписывается при открытии, в README предупреждение.
- [Общий компьютер: уведомления приходят тому, кто включал последним] → устройство переносится к текущей учётной записи, его видно в списке.

## Migration Plan

1. Выкладка релиза с миграцией `020` (новая таблица, старые данные не трогает).
2. На сервере: создать ключи, записать в `/etc/lcd/lcd.env`, `systemctl restart lcd`.
3. Сотрудники включают уведомления в «Безопасности»; на iPhone — сначала экран «Домой».

Откат: `deploy/publish.sh rollback`. Таблица `push_subscription` старому релизу не мешает. Без ключей уведомления выключаются без отката.

## Open Questions

- Доступны ли с сервера стенда `fcm.googleapis.com` и `web.push.apple.com` (нужен ли `LCD_PUSH_PROXY`) — проверить при выкладке.
