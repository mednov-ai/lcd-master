// Эскиз refresh-motion-palette: переключатели палитры и движения и немного «оживления» снимка главной.
// Цены в эскизе не пересчитываются при смене модели: это снимок iPhone 13 из локальной базы.
(function () {
  const root = document.documentElement;
  const params = new URLSearchParams(location.search);

  const PALETTES = [
    { id: 'now', name: 'Сейчас: бордо и чёрный', sw: ['#701c1f', '#1d181c'] },
    { id: 'a', name: 'А. Бордо + ночной синий', sw: ['#701c1f', '#1b2a4a'] },
    { id: 'b', name: 'Б. Синий главный', sw: ['#1e3a6e', '#701c1f'] },
    { id: 'c', name: 'В. Бордо + стальной', sw: ['#701c1f', '#2e3f55', '#eef1f5'] },
  ];
  const MOTION = [
    { id: 'now', name: 'Как сейчас' },
    { id: 'live', name: 'Живее: отклики на наведение, поиск, вкладки' },
    { id: 'lots', name: 'Много: то же + переливание «Записаться»' },
  ];

  function setPal(id) {
    if (id === 'now') root.removeAttribute('data-pal');
    else root.setAttribute('data-pal', id);
    sync();
  }
  function setMotion(id) {
    root.setAttribute('data-motion', id);
    sync();
  }

  // ---------- Контраст (WCAG 2.1) ----------
  function rgb(color) {
    const probe = document.createElement('i');
    probe.style.color = color;
    document.body.appendChild(probe);
    const m = getComputedStyle(probe).color.match(/\d+(\.\d+)?/g).map(Number);
    probe.remove();
    return m.slice(0, 3);
  }
  function lum(c) {
    const [r, g, b] = c.map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function ratio(a, b) {
    const x = lum(rgb(a));
    const y = lum(rgb(b));
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }
  function contrastRows() {
    const v = (n) => getComputedStyle(root).getPropertyValue(n).trim();
    const pairs = [
      ['Белый на «Записаться»', '#fff', v('--acc-main')],
      ['Белый на тёмной кнопке', '#fff', v('--acc2')],
      ['Белый на выбранной модели', '#fff', v('--sel')],
      ['Ссылка на белом', v('--link'), '#fff'],
      ['Серый текст на подложке', v('--muted'), v('--soft')],
    ];
    return pairs
      .map(([name, fg, bg]) => {
        const r = ratio(fg, bg);
        const ok = r >= 4.5 ? '✓' : '✗';
        return `<span>${name}: <b>${r.toFixed(1)}:1</b> ${ok}</span>`;
      })
      .join('');
  }

  // ---------- Панель эскиза ----------
  const panel = document.createElement('aside');
  panel.className = 'sk';
  panel.setAttribute('aria-label', 'Эскиз: палитра и движение');
  panel.innerHTML = `
    <div class="sk__top"><span>Эскиз: цвет и движение</span><button type="button" class="sk__toggle">Свернуть</button></div>
    <div class="sk__body">
      <div class="sk__group"><div class="sk__label">Палитра</div><div class="sk__opts" data-kind="pal"></div></div>
      <div class="sk__group"><div class="sk__label">Движение</div><div class="sk__opts" data-kind="motion"></div>
        <p class="sk__note">Наведите на модели, нажмите в поиск, отметьте услугу. При «уменьшить движение» в системе всё неподвижно.</p></div>
      <div class="sk__group"><div class="sk__label">Вкладки (как в админке)</div>
        <div class="sk-tabs" role="tablist"><button role="tab" aria-selected="true">Цены</button><button role="tab" aria-selected="false">Таблица</button><button role="tab" aria-selected="false">Словарь поиска</button><span class="sk-tabs__bar"></span></div></div>
      <div class="sk__group"><div class="sk__label">Контраст (нужно ≥ 4,5:1)</div><div class="sk__contrast"></div></div>
    </div>`;
  document.body.appendChild(panel);

  function fill(kind, items, current, onPick) {
    const box = panel.querySelector(`[data-kind="${kind}"]`);
    box.innerHTML = '';
    for (const it of items) {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-pressed', String(it.id === current));
      const sw = it.sw ? `<span class="sk__sw">${it.sw.map((c) => `<i style="background:${c}"></i>`).join('')}</span>` : '';
      b.innerHTML = `${sw}<span>${it.name}</span>`;
      b.addEventListener('click', () => onPick(it.id));
      box.appendChild(b);
    }
  }
  function sync() {
    const pal = root.getAttribute('data-pal') || 'now';
    const motion = root.getAttribute('data-motion') || 'now';
    fill('pal', PALETTES, pal, setPal);
    fill('motion', MOTION, motion, setMotion);
    panel.querySelector('.sk__contrast').innerHTML = contrastRows();
    const q = new URLSearchParams(location.search);
    q.set('pal', pal);
    q.set('motion', motion);
    history.replaceState(null, '', `?${q}`);
    placeBar();
    shimmerOne();
  }
  // На телефоне панель сначала свёрнута, чтобы видеть страницу.
  if (matchMedia('(max-width: 640px)').matches) {
    panel.setAttribute('hidden-body', '');
    panel.querySelector('.sk__toggle').textContent = 'Открыть';
  }
  panel.querySelector('.sk__toggle').addEventListener('click', (e) => {
    const hidden = panel.toggleAttribute('hidden-body');
    e.target.textContent = hidden ? 'Открыть' : 'Свернуть';
  });

  // Вкладки: черта едет к выбранной.
  const tabs = panel.querySelectorAll('.sk-tabs button');
  const bar = panel.querySelector('.sk-tabs__bar');
  function placeBar() {
    const on = panel.querySelector('.sk-tabs [aria-selected="true"]');
    bar.style.left = `${on.offsetLeft + 4}px`;
    bar.style.width = `${on.offsetWidth - 8}px`;
  }
  tabs.forEach((t) =>
    t.addEventListener('click', () => {
      tabs.forEach((x) => x.setAttribute('aria-selected', String(x === t)));
      placeBar();
    }),
  );

  // ---------- Услуги: отметка, итог, блик «Записаться» ----------
  const money = new Intl.NumberFormat('ru-RU');
  // «Записаться» в панели цен и в нижней панели телефона; кнопка в шапке не переливается.
  const book = [...document.querySelectorAll('.panel__act a[href="#book"], .dock a[href="#book"]')];
  function glint() {
    for (const b of book) {
      b.classList.remove('btn--glint');
      void b.offsetWidth;
      b.classList.add('btn--glint');
    }
    clearTimeout(glint.timer);
    glint.timer = setTimeout(() => book.forEach((b) => b.classList.remove('btn--glint')), 900);
  }
  function plural(n) {
    const m10 = n % 10;
    const m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return 'услуга';
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'услуги';
    return 'услуг';
  }
  function total() {
    const on = [...document.querySelectorAll('.svc.is-on')];
    const box = document.querySelector('.total');
    if (!box) return;
    box.style.display = on.length ? '' : 'none';
    const sum = on.reduce((s, r) => s + Number((r.querySelector('.svc__price')?.textContent || '').replace(/\D/g, '') || 0), 0);
    box.querySelector('span').textContent = `${on.length} ${plural(on.length)}`;
    box.querySelector('b').textContent = `${money.format(sum)} ₽`;
  }
  document.querySelectorAll('.svc').forEach((row) =>
    row.addEventListener('click', () => {
      const on = row.classList.toggle('is-on');
      row.setAttribute('aria-pressed', String(on));
      total();
      if (on) glint();
    }),
  );
  book.forEach((b) => b.classList.remove('btn--glint'));

  // ---------- Выбор модели ----------
  function pickModel(name) {
    const h = document.querySelector('.panel__model');
    if (!h) return;
    const fresh = h.cloneNode(false);
    fresh.textContent = name;
    h.replaceWith(fresh); // заново запускает рост черты под названием
  }
  document.querySelectorAll('.scroller').forEach((sc) =>
    sc.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      sc.querySelectorAll('button').forEach((x) => x.classList.toggle('is-on', x === b));
    }),
  );
  document.querySelectorAll('.quick:first-of-type .pill, .models button').forEach((b) =>
    b.addEventListener('click', () => pickModel(b.textContent.trim())),
  );

  // ---------- Поиск: подсказки ----------
  const field = document.querySelector('.search__field');
  const input = field?.querySelector('input');
  const names = [...new Set([...document.querySelectorAll('.quick .pill, .models button')].map((b) => b.textContent.trim()))];
  let list = null;
  function closeList() {
    list?.remove();
    list = null;
  }
  function openList() {
    closeList();
    const q = input.value.trim().toLowerCase();
    const found = names.filter((n) => !q || n.toLowerCase().includes(q)).slice(0, 4);
    if (!found.length) return;
    list = document.createElement('div');
    list.className = 'search__list';
    list.innerHTML = `<ul role="listbox">${found
      .map((n, i) => `<li role="option" class="${i === 0 ? 'is-active' : ''}"><span>${n}</span><small>модель</small></li>`)
      .join('')}</ul>`;
    list.addEventListener('pointerdown', (e) => e.preventDefault());
    list.querySelectorAll('li').forEach((li) => {
      li.addEventListener('mouseenter', () => list.querySelectorAll('li').forEach((x) => x.classList.toggle('is-active', x === li)));
      li.addEventListener('click', () => {
        pickModel(li.querySelector('span').textContent);
        input.value = '';
        input.blur();
      });
    });
    field.after(list);
  }
  if (input) {
    input.value = '';
    field.parentElement.classList.remove('search--filled');
    field.querySelector('.search__clear')?.remove();
    input.addEventListener('focus', openList);
    input.addEventListener('input', openList);
    input.addEventListener('blur', closeList);
  }

  // ---------- «Много»: переливается одна видимая главная кнопка ----------
  const shimmer = [...book, document.querySelector('.book button[type="submit"]')].filter(Boolean);
  shimmer.forEach((b) => b.classList.add('btn--shimmer', 'is-away'));
  function shimmerOne() {
    let running = false;
    for (const b of shimmer) {
      const visible = !b.classList.contains('is-away');
      b.classList.toggle('is-waiting', !visible || running);
      if (visible && !running) running = true;
    }
  }
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) e.target.classList.toggle('is-away', !e.isIntersecting);
    shimmerOne();
  });
  shimmer.forEach((b) => io.observe(b));

  // ---------- Начальное состояние из адреса: ?pal=a&motion=lots ----------
  const pal = params.get('pal');
  if (pal && pal !== 'now') root.setAttribute('data-pal', pal);
  root.setAttribute('data-motion', params.get('motion') || 'lots');
  sync();
})();
