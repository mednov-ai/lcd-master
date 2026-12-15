# Выкладка 15.12.2026: заявки сотрудникам — Telegram по учётной записи, итог звонка, уведомления в браузере

Релиз `3c777180a70c` (было `c04a5ee735f5`). Изменения `telegram-bots-without-mini-app`, `link-staff-telegram`, `request-call-outcome`, `add-staff-web-push`. Миграции `017`–`020`.

## Что вошло

- **Уведомления в браузере** (`add-staff-web-push`): продавец или администратор включает их в «Безопасности» → «Уведомления о заявках» на каждом устройстве. О новой заявке с сайта приходит «Новая заявка: модель, имя» (без телефона и комментария), нажатие открывает новые заявки. Права проверяются при каждой отправке. На iPhone и iPad — только для админки, добавленной на экран «Домой» (iOS 16.4+).
- **Путь заявки после звонка** (`request-call-outcome`): «Взял» → «Ждём клиента» (дата, время, точка) → «Оформлена» через создание заказа; «Отказ» с причиной и «Вернуть в работу»; заметки о звонках и история заявки; фильтр «Ждём клиента» и «Сегодня ждём: N».
- **Telegram** (`telegram-bots-without-mini-app`, `link-staff-telegram`): мини-приложение убрано, сотрудники подключают свой Telegram одноразовой ссылкой в «Безопасности». На стенде бот по-прежнему выключен: `api.telegram.org` с сервера недоступен.

## Настройка сервера

- Доступ к службам доставки с сервера есть, прокси не нужен: `fcm.googleapis.com` 404, `web.push.apple.com` 405, `updates.push.services.mozilla.com` 406, `*.notify.windows.com` 404 (ответы за 0,1–0,4 с). `api.telegram.org` — таймаут, как и раньше.
- Ключи VAPID созданы на сервере командой `lcd.jar --lcd.push-generate-keys` и записаны в `/etc/lcd/lcd.env` вместе с `LCD_PUSH_SUBJECT=https://play-and-say.ru/lcd`. Закрытый ключ сервер не покидал. Копия прежнего файла — `/etc/lcd/lcd.env.bak-20261215`.
- Nginx: отдельный `location = /lcd/admin.webmanifest` с типом `application/manifest+json` (раньше отдавался как `application/octet-stream`). Копия прежнего конфига — `/etc/nginx/snippets/lcd-preview.conf.bak-20261215`.

## Проверки

- Локально: `./gradlew build` (detekt, unit и интеграционные тесты, в том числе шифрование по примеру RFC 8291 и доставка зашифрованного уведомления на локальную «службу»); `npm run build` с ESLint; vitest — 114 passed; Playwright сайта — 114 passed, 8 skipped; Playwright админки с локальным backend — все прошли (включение уведомлений и показ уведомления service worker'ом в Chrome).
- `deploy/publish.sh`: дамп `/var/backups/lcd/lcd-20261215-111145-before-3c777180a70c.dump`, health поднялся; после записи ключей — перезапуск, health поднялся.
- Миграции применены до `020-push-subscription`.
- Отвечают 200: `/lcd/`, `/lcd/api/v1/catalog`, `/lcd/admin/`, `/lcd/admin-sw.js`, `/lcd/admin.webmanifest`, `/lcd/admin-icon-180.png`, `/`, `/repair_demo/`. `X-Robots-Tag: noindex, nofollow` на `/lcd/`. `/lcd/api/v1/admin/push` без входа — 401.
- `systemctl is-active lcd repairdevice` — active. Ошибок в журнале `lcd` после запуска нет.
- Память: доступно 770 МБ, RSS `lcd` — 392 МБ.
- Playwright стенда — 219 passed, 1 flaky (цены модели на WebKit 375, прошёл повторно; этот тест нестабилен и раньше), 12 skipped.

## Что осталось открытым

- Проверка на устройствах (задача 5.3): Android Chrome, Mac, iPhone с экрана «Домой» — включить, «Проверить», заявка с сайта, нажатие открывает новые заявки. Делается под учётной записью сотрудника, автотестам настоящие учётные записи не даём.
- Бот Telegram на стенде выключен до решения о прокси.

## Откат

`deploy/publish.sh rollback` — вернёт `c04a5ee735f5`. Перед этим перевести заявки «Ждём клиента» в «В работе» (команда в `deploy/README.md`). Новые таблицы и колонки старому релизу не мешают. Выключить только уведомления: очистить `LCD_PUSH_VAPID_PUBLIC_KEY` и `systemctl restart lcd`.
