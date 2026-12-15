# Выкладка на тестовый стенд

Стенд: https://play-and-say.ru/lcd/, сервер Selectel, SSH-алиас `repairdevice-selectel`. На сервере также работают RepairDevice, Play&Say и AWG relay — их не трогаем. Памяти 2 ГБ.

## Файлы

| Файл | Куда на сервере |
|---|---|
| `lcd.service` | `/etc/systemd/system/lcd.service` |
| `lcd.env.example` | образец для `/etc/lcd/lcd.env` (владелец `lcd`, права `0600`, значения — только на сервере) |
| `lcd-preview.conf` | `/etc/nginx/snippets/lcd-preview.conf` (подключается из `sites-available/play-and-say`) |
| `publish.sh` | запускается локально: сборка, загрузка, переключение, проверка |
| `telegram-webhook.sh` | `/opt/lcd/telegram-webhook.sh`: регистрация и удаление webhook, сброс кнопки меню |

Раскладка на сервере:
- `/opt/lcd/jre` — Java 25 (Java 21 RepairDevice не меняем);
- `/opt/lcd/releases/<ревизия>/lcd.jar`, ссылки `/opt/lcd/current` и `/opt/lcd/previous`;
- `/var/www/lcd-releases/<ревизия>/` и ссылка `/var/www/lcd-releases/current` — статика;
- `/var/backups/lcd/` — дампы базы перед каждой выкладкой.

## Первая установка

1. Java 25 в `/opt/lcd/jre`, пользователь `lcd`, база и роль `lcd` в PostgreSQL 16, каталоги `/opt/lcd`, `/var/log/lcd`, `/var/www/lcd-releases`.
2. `/etc/lcd/lcd.env` по образцу `lcd.env.example`, `chmod 600`, `chown lcd:lcd`.
3. `lcd.service` → `systemctl daemon-reload && systemctl enable lcd`.
4. Сохранить старые `/var/www/lcd/` и `lcd-preview.conf`, положить новый `lcd-preview.conf`, `nginx -t && systemctl reload nginx`.
5. `deploy/publish.sh`.
6. Первый админ (пароль из файла, файл потом удалить):
   ```bash
   sudo -u lcd /opt/lcd/jre/bin/java -jar /opt/lcd/current/lcd.jar --spring.main.web-application-type=none \
     --lcd.bootstrap-admin=<логин> --lcd.bootstrap-password-file=<файл>
   ```
   Переменные окружения для этой команды берутся из `/etc/lcd/lcd.env` (как в `telegram-webhook.sh`). Роли — `--lcd.bootstrap-roles=ADMIN,MASTER,SELLER` (по умолчанию только `ADMIN`, без `ADMIN` команда не сработает). Существующую учётную запись команда не меняет.

   Удалить сотрудника в админке нельзя, только отключить. Последнего активного администратора нельзя ни отключить, ни лишить роли `ADMIN`.

## Обычная выкладка

```bash
deploy/publish.sh
```

Скрипт:
1. собирает jar и frontend из закоммиченного состояния;
2. загружает релиз и делает `pg_dump`;
3. переключает `current`, перезапускает службу и ждёт health;
4. печатает `free -m` и RSS.

Если health не поднялся, скрипт возвращает предыдущий релиз. Повторный запуск безопасен: тот же релиз загружается поверх себя.

Откат вручную: `deploy/publish.sh rollback`. Миграции Liquibase назад не откатываются. Если новая схема мешает старому релизу, восстановить базу из дампа в `/var/backups/lcd/`.

Откат на релиз до `request-call-outcome` (11.12.2026): старый код не знает статуса «Ждём клиента». Перед `rollback` перевести такие заявки в «В работе»: `sudo -u postgres psql lcd -c "update repair_request set status = 'IN_PROGRESS' where status = 'WAITING'"`. Колонки визита и отказа и таблица `request_event` старому релизу не мешают.

## Telegram

Бот работает в чате: клиенту пишет о статусе заказа, сотрудникам присылает заявки с сайта в личный чат. Мини-приложения и группы сотрудников нет (11.12.2026).

1. Проверить доступ с сервера: `curl -sS -o /dev/null -w '%{http_code}\n' https://api.telegram.org/`. Если ответа нет — нужен прокси `LCD_TELEGRAM_PROXY` (решение за заказчиком).
2. В BotFather создать бота. Main Mini App не включать; `/setjoingroups` → Disable (в группах бот всё равно молчит).
3. В `/etc/lcd/lcd.env` заполнить `LCD_TELEGRAM_BOT_TOKEN`, `LCD_TELEGRAM_BOT_USERNAME` (без `@`) и `LCD_TELEGRAM_WEBHOOK_SECRET` (`openssl rand -hex 32`). Затем `systemctl restart lcd`. Если в файле осталась переменная группы сотрудников из прошлой версии, удалить её: она больше не читается.
4. Зарегистрировать webhook (сообщения и нажатия кнопок) и вернуть стандартную кнопку меню: `/opt/lcd/telegram-webhook.sh register`. Повторять после каждой выкладки, где менялся бот.
5. Сотрудники подключают Telegram сами: продавец или администратор открывает в админке «Безопасность» → «Подключить Telegram», сканирует QR-код телефоном и нажимает «Запустить». Ссылка одноразовая, действует 10 минут. Заявки приходят только тем, у кого учётная запись включена и есть роль продавца или администратора; отключили учётную запись или сняли роль — новые заявки перестают приходить сразу. Администратор видит отметку «Telegram» в «Сотрудниках» и может отвязать.
6. Проверить:
   - `/start` в боте отвечает, внизу кнопки «Мои заказы» и «Поделиться номером»;
   - сотрудник подключил Telegram, заявка с сайта приходит ему в личный чат, «Взял» переводит её в «В работе» с его именем в админке;
   - QR-код Telegram в квитанции и кнопка на странице отслеживания открывают бота на карточке заказа;
   - смена статуса заказа на «Готов» приходит клиенту, который открыл бота по QR-коду.

Откат Telegram:
1. `/opt/lcd/telegram-webhook.sh delete`;
2. очистить `LCD_TELEGRAM_BOT_TOKEN` и выполнить `systemctl restart lcd`.

Без токена заказы, заявки и ссылка отслеживания работают, кнопок и QR-кодов Telegram нет, блок «Telegram» в «Безопасности» скрыт. Пока никто из сотрудников не подключил Telegram, заявки видны только в админке.

## Уведомления в браузере

Новые заявки с сайта приходят сотрудникам уведомлением браузера (web push, 15.12.2026). Без ключей уведомления выключены, остальное работает.

1. Проверить доступ с сервера к службам доставки:
   ```bash
   for h in fcm.googleapis.com web.push.apple.com updates.push.services.mozilla.com; do
     curl -sS -o /dev/null -w "$h %{http_code}\n" --max-time 10 https://$h/ || echo "$h нет ответа"
   done
   ```
   Любой код ответа (404, 405) — служба доступна. Если ответа нет — нужен прокси `LCD_PUSH_PROXY` (`host:port`).
2. Создать ключи (один раз, база не нужна, ничего не сохраняется):
   ```bash
   sudo -u lcd /opt/lcd/jre/bin/java -jar /opt/lcd/current/lcd.jar --lcd.push-generate-keys
   ```
   Обе строки добавить в `/etc/lcd/lcd.env`, там же `LCD_PUSH_SUBJECT=https://<адрес сайта>` (или `mailto:`). Затем `systemctl restart lcd`. Ключи без причины не менять: после смены уведомления не приходят на устройства, где админку ещё не открывали (при открытии она переподписывается сама).
3. Проверить, что манифест и service worker отдаются: `curl -sI https://<сайт>/lcd/admin.webmanifest` и `.../lcd/admin-sw.js` — 200.
4. Сотрудники включают уведомления сами: «Безопасность» → «Уведомления о заявках» → «Включить на этом устройстве», на каждом телефоне и компьютере отдельно. Работает у продавцов и администраторов.
   - **Android, компьютер:** Chrome, Edge, Firefox, Safari на Mac — прямо из браузера.
   - **iPhone, iPad** (iOS 16.4 и новее): в Safari открыть админку → «Поделиться» → «На экран „Домой“» → открыть админку со значка → войти → включить уведомления.
5. «Проверить» в блоке шлёт проверочное уведомление на свои устройства. Затем отправить заявку с сайта: должно прийти «Новая заявка: модель, имя», нажатие открывает новые заявки.

Откат: очистить `LCD_PUSH_VAPID_PUBLIC_KEY` и выполнить `systemctl restart lcd` — блок скрывается, уведомления не уходят. Таблица `push_subscription` старому релизу не мешает.

## Проверки после выкладки

- `nginx -t`.
- `/lcd/`, `/lcd/api/v1/catalog`, `/lcd/o/<код>`, `/lcd/tg/`, `/`, `/repair_demo/` отвечают 200.
- `X-Robots-Tag: noindex` на `/lcd/`.
- `systemctl is-active repairdevice` — active.
- RSS `lcd` и `free -m` записать в отчёт `deploy/reports/<дата>-<изменение>.md`.

Ключи доступа (passkey) привязаны к домену `play-and-say.ru`. После переезда на lcd-master.ru их нужно зарегистрировать заново. Вход по паролю при этом остаётся.
