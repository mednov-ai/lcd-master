# Frontend LCD-Master

Одно SPA на React и Vite. На тестовом стенде приложение отдаётся по пути `/lcd/`, будущий сайт будет в корне домена. Путь задаёт переменная сборки `LCD_BASE_PATH` (по умолчанию `/lcd/`, для корня — `LCD_BASE_PATH=/ npm run build`); в коде он доступен как `import.meta.env.BASE_URL`, писать `/lcd` в коде нельзя. Части, из которых оно состоит (решение в `openspec/changes/add-repair-orders/design.md`):

| Путь | Что это | Загрузка |
| --- | --- | --- |
| `/lcd/` | публичная страница цен | основной бандл |
| `/lcd/o/:code` | страница заказа по ссылке | отдельный чанк |
| `/lcd/admin/*` | админка | отдельный чанк |
| `/lcd/tg/*` | мини-приложение Telegram | отдельный чанк |

## Папки

```
src/main.tsx    точка входа
src/app/        маршрутизатор, загрузка частей, «нет такой страницы»
src/ui/         стили бренда, Button, Field, Toast, LcdLogo/LcdLoader, useDelayed
src/api/        клиент openapi-fetch, useQuery/useSubmit, типы из OpenAPI
src/i18n/       ru.json — все тексты интерфейса, в коде только ключи
src/site/       публичная страница
src/track/      страница заказа
src/admin/      админка
src/tg/         мини-приложение
```

## Команды

- `npm run dev` — dev-сервер на http://localhost:5173/lcd/, проксирует `/lcd/api` на `127.0.0.1:8090` (другой адрес — переменная `LCD_API_PROXY`, например `LCD_API_PROXY=http://127.0.0.1:8091 npm run dev`);
- `npm run build` — проверка типов, ESLint и сборка в `dist/`;
- `npm test` — Vitest;
- `npm run test:e2e` — Playwright: сам собирает проект и запускает `vite preview`. Тесты идут в установленном Google Chrome (`channel: 'chrome'`), отдельно скачивать браузеры Playwright не нужно;
- `npm run api:generate` — типы из `src/api/openapi.json`;
- `npm run format` — Prettier.

Чтобы обновить `src/api/openapi.json`, запустите backend с профилем `dev` и сохраните ответ http://127.0.0.1:8090/lcd/api/v3/api-docs.

## Правила

- Ошибка сервера показывается плашкой внизу экрана (`useToast`). Ошибки полей — у полей (`useSubmit().fieldErrors`). Конфликт версий отображается так: `useSubmit().stale`, ввод в форме остаётся.
- Индикатор загрузки — только `LcdLoader` или `Button busy`. Он появляется, если ждём дольше ~300 мс (`useDelayed`).
- Русских букв в `.ts` и `.tsx` нет. Тексты интерфейса — в `src/i18n/ru.json`.
