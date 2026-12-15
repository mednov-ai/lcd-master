## 1. Покачивание главной кнопки

- [x] 1.1 В `src/ui/motion.css` поставить `--shimmer-cycle: 5.5s`, в `@keyframes btn-shimmer` (`src/ui/controls.css`) конец прохода перенести на 12% — проход остаётся ~0,65 с; проверить: `tests/motion.spec.ts` про переливание зелёный
- [x] 1.2 Добавить `@keyframes btn-sway` на свойстве `rotate` (0 → −3° → +3° → −1,5° → 0 за первые ~10% цикла) и правило для `.btn--shimmer:not([data-rest]):not(:disabled)` в `prefers-reduced-motion: no-preference`, снятое под `:hover`, `:focus-visible`, `:active`; проверить вручную в браузере и тестом 3.3
- [x] 1.3 Убедиться, что «Отправить» в форме и «Записаться» в плашке, панели и нижней панели получают покачивание, а кнопка в шапке — нет; проверить: Playwright, `getComputedStyle(...).animationName`

## 2. Шторка блоков

- [x] 2.1 Модуль `src/site/reveal.ts` (`watchReveal`, ref-колбэк `revealRef`, как `shimmer.ts`; срабатывает до отрисовки): блок на экране — без шторки, иначе `data-reveal="armed"` и проверка при прокрутке (15%; не `IntersectionObserver` — см. design.md), открытие по `focusin`, сразу `is-shown` при `prefers-reduced-motion: reduce`, снятие наблюдения после открытия; проверить: unit-тест в `src/site/reveal.test.ts` (jsdom, подменённый `IntersectionObserver`)
- [x] 2.2 Стили шторки в `src/site/below.css`: `clip-path: polygon(…)` с наклоном `--reveal-slant` для `[data-reveal='armed']` и `[data-reveal='opening']`, переход 0,6 с, только в `no-preference`; проверить: `npm run lint`, `npm run build`
- [x] 2.3 Подключить `revealRef` к `Reviews`, `GearStrip`, `PointsBlock`, `MapBlock`, `BookingSection` (не к `PricesBlock` и не к `HomeTop`); проверить: блоки открываются в браузере на 375 и 1440 px

## 3. Тесты

- [x] 3.1 В `tests/motion.spec.ts` заменить «blocks do not move in on scroll» тестом: отзывы до прокрутки взведены, после — открыты, рамка блока не изменилась; прокрутка вверх-вниз не закрывает блок
- [x] 3.2 Тест «обновление посередине»: страница с прокруткой до карты после `reload` — видимые блоки сразу `is-shown` без перехода; тест «переход по `#book`» — форма на том же месте и открыта
- [x] 3.3 Тест reduced motion (`page.emulateMedia({ reducedMotion: 'reduce' })`): у блоков нет накладки, у главной кнопки `animation-name` без `btn-sway`; тест покачивания: у отдыхающей кнопки (`data-rest`) и под указателем — нет `btn-sway`
- [x] 3.4 Прогнать `npm run lint`, `npx vitest run`, `npx playwright test` в `frontend/` — всё зелёное, `tests/home-steady.spec.ts` в том числе
- [x] 3.5 Шапка при прокрутке не тянет страницу вверх на 10 px (найдено тестом 3.1): отступ под шапкой в `src/site/home.css` в такт её высоте; проверить: тест в `tests/home-steady.spec.ts` падает без исправления и проходит с ним

## 4. Документы и выкладка

- [x] 4.1 Обновить AGENTS.md («Стиль сайта → Движение»): шторка блоков и покачивание кнопки, решение пользователя 15.12.2026; убрать «Без анимации при прокрутке, „появления блоков“»
- [ ] 4.2 Проверить на стенде после выкладки (`npx playwright test -c playwright.stand.config.ts`) и вручную: обновление главной без дёрганья, шторки при прокрутке, покачивание кнопки
