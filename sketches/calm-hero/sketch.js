// Price panel of the sketch: iPhone 11 prices from the stand (08.12.2026).
const priced = [
  { id: 'display', name: 'Замена дисплея', rub: 3890, from: true },
  { id: 'glass', name: 'Замена стекла дисплея', rub: 3390, from: true },
  { id: 'battery', name: 'Замена аккумулятора', rub: 3290 },
  { id: 'port', name: 'Замена разъёма зарядки', rub: 2490 },
  { id: 'speaker', name: 'Замена слухового динамика', rub: 990, from: true },
  { id: 'cam', name: 'Замена основной камеры', rub: 2990 },
  { id: 'front', name: 'Замена фронтальной камеры', rub: 2990 },
  { id: 'back', name: 'Замена заднего стекла', rub: 3490 },
  { id: 'boot', name: 'Не включается, висит на логотипе', rub: 990, from: true },
  { id: 'board', name: 'Ремонт материнской платы', rub: 4000, from: true },
  { id: 'faceid', name: 'Восстановление Face ID', rub: 4490, from: true },
  { id: 'modem', name: 'Восстановление модема', rub: 6000, from: true },
];
const quiet = [
  { id: 'water', name: 'Восстановление после залития' },
  { id: 'pmic', name: 'Замена контроллера питания' },
  { id: 'antenna', name: 'Замена антенны Wi-Fi / GSM' },
  { id: 'wifi', name: 'Ремонт Wi-Fi и Bluetooth' },
  { id: 'codec', name: 'Замена аудиокодека' },
  { id: 'touchid', name: 'Восстановление Touch ID' },
  { id: 'body', name: 'Ремонт корпуса' },
  { id: 'soft', name: 'Программный ремонт' },
];

const picked = new Set();
const rub = (n) => n.toLocaleString('ru-RU').replace(/ /g, ' ') + ' ₽';
const price = (s) => (s.rub ? (s.from ? 'от ' : '') + rub(s.rub) : 'после диагностики');

function rowHtml(s, box) {
  const mark = box ? '<span class="row__box"></span>' : '';
  return `<li><button type="button" class="row" data-id="${s.id}">${mark}<span>${s.name}</span><span class="row__price">${price(s)}</span></button></li>`;
}

// The six most asked repairs stay in view; the rest folds away so the panel is not taller than the hero.
const topIds = ['display', 'glass', 'battery', 'port', 'back', 'cam'];
const shown = priced.filter((s) => topIds.includes(s.id));
const rest = priced.filter((s) => !topIds.includes(s.id));
document.getElementById('rows').innerHTML = shown.map((s) => rowHtml(s, true)).join('');
document.getElementById('rows-quiet').innerHTML =
  rest.map((s) => rowHtml(s, true)).join('') + quiet.map((s) => rowHtml(s, false)).join('');
document.getElementById('more-sum').textContent = `Все работы: ещё ${rest.length + quiet.length}`;

function render() {
  for (const el of document.querySelectorAll('.panel .row')) {
    el.classList.toggle('is-on', picked.has(el.dataset.id));
  }
  const list = priced.filter((s) => picked.has(s.id));
  const total = document.getElementById('total');
  total.hidden = list.length === 0;
  if (list.length === 0) return;
  const sum = list.reduce((a, s) => a + s.rub, 0);
  const from = list.some((s) => s.from);
  const word = list.length === 1 ? 'услуга' : list.length < 5 ? 'услуги' : 'услуг';
  document.getElementById('total-count').textContent = `${list.length} ${word}`;
  document.getElementById('total-sum').textContent = (from ? 'от ' : '') + rub(sum);
  document.getElementById('panel-tag').textContent = 'Цены на ремонт';
}

document.querySelector('.panel').addEventListener('click', (e) => {
  const row = e.target.closest('.row');
  if (!row || !priced.some((s) => s.id === row.dataset.id)) return;
  const id = row.dataset.id;
  if (picked.has(id)) picked.delete(id);
  else picked.add(id);
  render();
});

// "What happened?" ticks the matching service, or opens the quiet list for water damage.
document.getElementById('symptoms').addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const id = btn.dataset.svc;
  btn.classList.toggle('is-on');
  const row = document.querySelector(`.row[data-id="${id}"]`);
  if (priced.some((s) => s.id === id)) {
    if (btn.classList.contains('is-on')) picked.add(id);
    else picked.delete(id);
    render();
  }
  if (!topIds.includes(id)) document.querySelector('.more').open = true;
  row.classList.remove('is-flash');
  void row.offsetWidth;
  row.classList.add('is-flash');
});

for (const chip of document.querySelectorAll('.chip')) {
  chip.addEventListener('click', () => {
    for (const c of document.querySelectorAll('.chip')) c.classList.toggle('is-on', c === chip);
  });
}
