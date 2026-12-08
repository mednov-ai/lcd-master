# Выкладка 08.12.2026: приём в ремонт на Совхозной 4 с1

Релиз `9088fb5c4270` (было `320be39d78c1`). Без OpenSpec-изменения: правка одной подписи по ответу заказчика.

## Что вошло

- Заказчик 08.12.2026: точка Совхозная 4 с1 принимает устройства в ремонт, но не чинит, ремонт делают на Совхозной 18.
- Подпись услуг 4 с1 на карте, в списке адресов и в подвале: «Приём в ремонт, аксессуары и поклейка защитных стёкол» (было «Аксессуары и поклейка защитных стёкол»), `frontend/src/i18n/ru.json`.
- Спецификация `openspec/specs/locations-reviews/spec.md` приведена в соответствие.
- Миграций и изменений backend нет.

Вне релиза, отдельно: эскиз варианта Б для заказчика — https://play-and-say.ru/lcd/sketch/ (статика `/var/www/lcd-sketch/`, свой `location` в `lcd-preview.conf`).

## Проверки

- Локально: `vitest` — 63 теста, `npm run build` с ESLint — без ошибок.
- `deploy/publish.sh`: дамп `/var/backups/lcd/lcd-20261208-191137-before-9088fb5c4270.dump`, health поднялся.
- Новая подпись есть в выложенном бандле.
- Отвечают 200: `/lcd/`, `/lcd/api/v1/catalog`, `/lcd/tg/`, `/lcd/sketch/`, `/`, `/repair_demo/`. `X-Robots-Tag: noindex, nofollow` на `/lcd/`.
- `systemctl is-active lcd repairdevice nginx` — все active.
- Память: доступно 769 МБ, RSS `lcd` — 368 МБ.
- Playwright `tests/stand/site.spec.ts` (Chromium и WebKit, 375 и 1440 px) — 28 passed.

## Откат

`deploy/publish.sh rollback` — вернёт `320be39d78c1`. База не менялась.
