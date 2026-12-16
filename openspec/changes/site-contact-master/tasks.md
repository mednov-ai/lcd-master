## 1. Backend: способ связи в заявке и полный адрес

- [x] 1.1 Добавить `contactChannel: ContactChannel? = null` в `RequestForm` и записывать его в `RequestService` при создании заявки. Тест MockK в `requests` проверяет, что значение доходит до сущности, а без поля остаётся `null`.
- [x] 1.2 Интеграционный тест (`app`, Testcontainers): `POST /api/v1/requests` с `"contactChannel":"WHATSAPP"` сохраняет `contact_channel = WHATSAPP`; с `"FAX"` даёт 400, заявки нет.
- [x] 1.3 Миграция `023-point-full-address.yaml`: `update shop_point` для двух точек с `where id = … and address = '<старое>'` и `rollback`. Тест миграции: адреса стали «г. Химки, мкр. Левобережный, ул. Совхозная, 18» и «…, ул. Совхозная, 4, стр. 1 (стойка в галерее у «Пятёрочки»)», изменённый вручную адрес не тронут: условие `where address = <старое>` в changeset (отдельным тестом не проверяется).
- [x] 1.4 Обновить схему API фронтенда (`openapi-typescript`). Проверить, что `./gradlew check` проходит (detekt, `ArchitectureTest`, тесты сообщений).

## 2. Frontend: общий модуль ссылок

- [x] 2.1 Перенести `contactLink`, `Channel`, `CHANNELS`, `MESSENGERS` из `src/admin/contact/contactLinks.ts` в `src/contact/links.ts` и перевести импорты админки. Проверить, что `contact.test.ts` и `ContactButtons.test.tsx` проходят без изменений.
- [x] 2.2 Функция `masterMessage(model, services)` с текстами `site.contactMaster.message` и `messageNoServices` из `ru.json`. Unit-тест: с услугами, без услуг, услуги через запятую.

## 3. Frontend: блок и окно связи

- [x] 3.1 Компонент `ContactMaster` в панели цен после `Symptoms`: стальной блок со срезанным углом, заголовок, строка пояснения, кнопка «Связаться с мастером». Тексты в `ru.json`. Проверить в браузере на 1440 и 375 px.
- [x] 3.2 Окно `ContactSheet` на `<dialog>`: подзаголовок с моделью, четыре строки-ссылки с иконками SVG, крестик, закрытие по подложке. До 640 px — лист снизу, при `prefers-reduced-motion` без движения. Esc закрывает только окно (`preventDefault`), фокус возвращается на кнопку. Файлы не длиннее 300 строк, функции не длиннее 80 (`npm run lint`).
- [x] 3.3 Строки WhatsApp и Telegram — `<a target="_blank">` на `MAIN_PHONE` с текстом из 2.2, в `onClick` текст копируется в буфер. «Позвонить» — `tel:`. «Оставить заявку» закрывает окно и ведёт к форме, как «Записаться».
- [x] 3.4 Playwright `tests/home-contact.spec.ts` (Chromium и WebKit, 1440 и 375 px):
  - блока нет до выбора модели, после выбора он есть;
  - `href` WhatsApp и Telegram содержат номер и модель с отмеченной услугой;
  - запросов к API при нажатии на мессенджер нет;
  - Esc закрывает окно, модель и отметка остаются;
  - «Оставить заявку» ведёт к форме с моделью;
  - окно само не появляется.

## 4. Frontend: способ связи в форме записи

- [x] 4.1 Ряд «Как с вами связаться» в `BookingSection`: три переключателя с `aria-pressed`, повторное нажатие снимает выбор, значение уходит в `contactChannel`. Высота как у полей (`--control-h`). Дополнить `home-booking.spec.ts`: выбор WhatsApp попадает в тело запроса, без выбора уходит `contactChannel: null`.

## 5. Frontend: полный адрес

- [x] 5.1 Добавить `site.points.<org>.address` в `ru.json`, `pointText` принимает `'address'`. У Совхозной, 18 убрать `note` «Левобережный микрорайон».
- [x] 5.2 Показать `address` в блоке точек, в списке у карты, в финальном блоке записи и в подвале. В заголовках и метках карты оставить `title`. Проверить скриншотом на 375 px, что адрес переносится и ничего не обрезано; `home-steady.spec.ts` и `home.spec.ts` проходят.

## 6. Документы и выкладка

- [x] 6.1 AGENTS.md:
  - в «Связь с клиентом» заменить «Посетитель на сайте способ связи не выбирает» новым решением: блок «Связаться с мастером», окно, способ в форме;
  - записать, что обращения в мессенджер в админке не видны.
- [x] 6.2 Полная проверка: `./gradlew build` в `backend`, `npm run build` и `npx playwright test` в `frontend` — всё зелёное.
- [ ] 6.3 Выкладка на стенд (`deploy/publish.sh`), прогон `playwright.stand.config.ts`, отчёт `deploy/reports/2026-12-XX-site-contact-master.md`. Проверить с телефона, что `wa.me/79636564312` и `t.me/+79636564312` открывают чат с текстом. Если Telegram не открывает чат по номеру — сообщить пользователю.
