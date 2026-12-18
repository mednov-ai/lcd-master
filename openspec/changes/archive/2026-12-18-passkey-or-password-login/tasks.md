## 1. Backend: пароль впускает сразу

- [x] 1.1 Написать падающие тесты в `IdentityServicesTest`: верный пароль сотрудника с ключом → `FULL`, права в сессии, атрибутов незавершённого входа нет; `state()` после этого — `FULL`. Проверка: `./gradlew :identity:test` падает на новых тестах
- [x] 1.2 `AuthService.passwordLogin`: убрать ветку с ключами, всегда `establish` и `fullState`; `state()` — без `pendingUsername`. Проверка: тесты 1.1 зелёные
- [x] 1.3 Удалить `AuthStage.PASSKEY_REQUIRED`, `Metadata.Session.PENDING_USER/PENDING_AT/PENDING_TTL_MINUTES`, коды `auth.passkey.not-pending`, `auth.passkey.foreign` и их тексты в `messages.properties`. Проверка: `./gradlew :identity:test :app:test --tests '*Messages*'` (коды объявлены только в `Metadata.kt`, у каждого есть текст)

## 2. Backend: вход ключом без пароля

- [x] 2.1 Тесты (MockK) для `passkeyOptions` без незавершённого входа: параметры с пустым `allowCredentials`, сохранены в сессии. Тесты `passkeyLogin`: успешный ключ → `FULL` под владельцем ключа; учётная запись отключена или не найдена → `auth.passkey.failed`; временный пароль → только `PASSWORD_CHANGE_REQUIRED`; ошибка проверки подписи → `auth.passkey.failed` и неудача записана по адресу. Проверка: тесты падают до 2.2–2.3
- [x] 2.2 `LoginAttempts`: методы `checkAddress`/`failedAddress` по ключу `ip:<адрес>`, тест в `IdentityServicesTest` (10 неудач с адреса блокируют и пароль, и ключ с этого адреса, другой адрес не задет)
- [x] 2.3 `AuthService.passkeyOptions` — анонимный запрос параметров; `passkeyLogin` — без `pendingUsername`, владелец из `relying.authenticate`, проверка `enabled`, `establish`. Убрать `pendingUsername` и `userToken`. Проверка: тесты 2.1 зелёные, `./gradlew :identity:detekt` без замечаний
- [x] 2.4 `AuthIntegrationTest` (Testcontainers): переписать сценарий «пароль → `PASSKEY_REQUIRED`» на «пароль при ключе → `FULL`»; добавить анонимный `POST /auth/passkey/options` → 200 с пустым `allowCredentials`. Проверка: `./gradlew :app:test --tests AuthIntegrationTest`
- [x] 2.5 `RoleMatrixTest` и `SecurityConfig`: убедиться, что `/api/v1/auth/passkey/**` доступны анонимно с CSRF, как и раньше. Проверка: `./gradlew check` в `backend/`

## 3. Frontend: страница входа

- [x] 3.1 Перегенерировать `src/api/schema.d.ts` (стадии без `PASSKEY_REQUIRED`), убрать её из `auth.tsx` и `LoginPage.tsx`. Проверка: `npx tsc --noEmit`
- [x] 3.2 `webauthn.ts`: `getAssertion(options, { mediation, signal })`, функция `conditionalAvailable()` на `PublicKeyCredential.isConditionalMediationAvailable`; модульные тесты (`vitest`) на отмену и параметры. Проверка: `npm test -- webauthn`
- [x] 3.3 Новый `src/admin/auth/PasskeySignIn.tsx`: кнопка «Войти с ключом» с `usePrepared`, фоновый conditional-запрос с `AbortController`, отмена фонового запроса перед кнопкой и отправкой пароля, перезапуск после неудачи; отмена окна без плашки, `auth.passkey.failed` — плашкой. Кнопки нет без поддержки ключей
- [x] 3.4 `LoginPage.tsx`: одна форма пароля, ниже разделитель «или» и `PasskeySignIn`; удалить `PasskeyStep` и `automaticPasskey`; после входа — `forgetLater()`, `refreshCsrf()`, `setState`. Проверка: `npm run lint` (300 строк на файл, 80 на функцию)
- [x] 3.5 `ru.json`: убрать неиспользуемые ключи шага ключа, добавить «или», переписать `security.passkeysText` и `offer` под «вход без пароля». Проверка: тест неиспользуемых ключей словаря (если есть) и `npm run build`

## 4. Проверка в браузере

- [x] 4.1 `tests/admin/auth.spec.ts`: сотрудник с ключом входит паролем сразу (окно ключа не открывается, шага ключа нет); вход кнопкой «Войти с ключом» без логина и пароля (виртуальный ключ CDP с `hasResidentKey: true`); ссылка на заказ без входа → вход ключом → карточка заказа; отключённый сотрудник ключом не входит. Проверка: `npx playwright test tests/admin/auth.spec.ts`
- [x] 4.2 `tests/admin/passkeys.spec.ts`: обновить сценарии, где после пароля ждали шаг ключа. Проверка: `npx playwright test tests/admin/passkeys.spec.ts`
- [x] 4.3 WebKit: страница входа без ошибок в консоли, кнопка ключа видна, отправка пароля работает (`mobile-webkit`). Проверка: `npx playwright test tests/admin/auth.spec.ts --project=mobile-webkit`
- [ ] 4.4 `tests/stand/admin.spec.ts`: вход тестового администратора ключом через кнопку на странице входа (без пароля) и отдельно паролем. Проверка — после выкладки, с `LCD_STAND_ADMIN`

## 5. Документы

- [x] 5.1 AGENTS.md, «Вход в админку»: заменить «логин и пароль, затем ключ доступа» и абзац про окно ключа после пароля на «пароль или ключ» (решение 18.12.2026, `passkey-or-password-login`), записать принятый риск и что необнаруживаемые ключи входят только паролем
- [x] 5.2 Полная проверка: `./gradlew check` в `backend/`, `npm run build` и `npx playwright test tests/admin` во `frontend/`
