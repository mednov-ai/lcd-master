# Выкладка на тестовый стенд

Стенд: https://play-and-say.ru/lcd/, сервер Selectel, SSH-алиас `repairdevice-selectel`. На сервере также работают RepairDevice, Play&Say и AWG relay — их не трогаем. Памяти 2 ГБ.

## Файлы

| Файл | Куда на сервере |
|---|---|
| `lcd.service` | `/etc/systemd/system/lcd.service` |
| `lcd.env.example` | образец для `/etc/lcd/lcd.env` (владелец `lcd`, права `0600`, значения — только на сервере) |
| `lcd-preview.conf` | `/etc/nginx/snippets/lcd-preview.conf` (подключается из `sites-available/play-and-say`) |
| `publish.sh` | запускается локально: сборка, загрузка, переключение, проверка |
| `telegram-webhook.sh` | `/opt/lcd/telegram-webhook.sh`: регистрация и удаление webhook |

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

## Telegram

1. Проверить доступ с сервера: `curl -sS -o /dev/null -w '%{http_code}\n' https://api.telegram.org/`. Если ответа нет — нужен прокси `LCD_TELEGRAM_PROXY` (решение за заказчиком).
2. В BotFather:
   - создать бота;
   - включить Main Mini App с адресом `<LCD_PUBLIC_URL>/tg/` (на стенде `https://play-and-say.ru/lcd/tg/`).
3. В `/etc/lcd/lcd.env` заполнить `LCD_TELEGRAM_BOT_TOKEN`, `LCD_TELEGRAM_BOT_USERNAME` и `LCD_TELEGRAM_WEBHOOK_SECRET` (`openssl rand -hex 32`). Затем `systemctl restart lcd`.
4. Зарегистрировать webhook и кнопку меню: `/opt/lcd/telegram-webhook.sh register`.
5. Проверить:
   - `/start` в боте отвечает;
   - мини-приложение открывается;
   - на странице отслеживания есть кнопка Telegram.

Откат Telegram:
1. `/opt/lcd/telegram-webhook.sh delete`;
2. очистить `LCD_TELEGRAM_BOT_TOKEN` и выполнить `systemctl restart lcd`.

Без токена заказы и ссылка отслеживания работают, кнопки Telegram нет.

## Проверки после выкладки

- `nginx -t`.
- `/lcd/`, `/lcd/api/v1/catalog`, `/lcd/o/<код>`, `/lcd/tg/`, `/`, `/repair_demo/` отвечают 200.
- `X-Robots-Tag: noindex` на `/lcd/`.
- `systemctl is-active repairdevice` — active.
- RSS `lcd` и `free -m` записать в отчёт `deploy/reports/<дата>-<изменение>.md`.

Ключи доступа (passkey) привязаны к домену `play-and-say.ru`. После переезда на lcd-master.ru их нужно зарегистрировать заново. Вход по паролю при этом остаётся.
