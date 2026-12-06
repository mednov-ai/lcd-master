// Эскиз split-points-and-backdrop: переключатель вариантов фона. ?bg=a|b|none&arcs=on, ?ui=off прячет панель.
(function () {
  const root = document.documentElement;
  const params = new URLSearchParams(location.search);
  const VARIANTS = [
    { name: 'Сейчас', bg: 'none', arcs: 'off' },
    { name: 'A. Листы на стали', bg: 'a', arcs: 'off' },
    { name: 'B. Скосы 60°', bg: 'b', arcs: 'off' },
    { name: 'C. Дуги кольца', bg: 'none', arcs: 'on' },
    { name: 'A + C', bg: 'a', arcs: 'on' },
    { name: 'B + C', bg: 'b', arcs: 'on' },
  ];
  function apply(v) {
    root.dataset.bg = v.bg;
    root.dataset.arcs = v.arcs;
    for (const b of box.querySelectorAll('button[data-i]'))
      b.setAttribute('aria-pressed', String(VARIANTS[b.dataset.i] === v));
  }
  const box = document.createElement('div');
  box.className = 'bg-switch';
  box.innerHTML = '<b>Фон страницы</b>';
  VARIANTS.forEach((v, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.i = i;
    b.textContent = v.name;
    b.onclick = () => apply(v);
    box.append(b);
  });
  const hide = document.createElement('button');
  hide.className = 'hide';
  hide.type = 'button';
  hide.textContent = 'Скрыть';
  hide.onclick = () => (root.dataset.switch = 'hidden');
  box.append(hide);
  document.body.append(box);
  if (params.get('ui') === 'off') root.dataset.switch = 'hidden';
  const start =
    VARIANTS.find((v) => v.bg === (params.get('bg') || 'none') && v.arcs === (params.get('arcs') || 'off')) ||
    VARIANTS[1];
  apply(start);
})();
