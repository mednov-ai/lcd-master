// Variant B: prices open on a model choice; a reminder floats while neither the search nor the prices are on screen.
const prices = document.getElementById('prices');
const find = document.getElementById('find');
const q = document.getElementById('q');
const nudge = document.getElementById('nudge');
const nudgeAsk = document.getElementById('nudge-ask');
const nudgeSum = document.getElementById('nudge-sum');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const behavior = reduced ? 'auto' : 'smooth';

function openPrices(model) {
  document.getElementById('model').textContent = model;
  document.getElementById('nudge-model').textContent = model;
  document.getElementById('sketch-note').hidden = model === 'iPhone 11';
  prices.dataset.open = 'true';
  // Wait one frame so the panel starts opening, then bring it to the top under the header.
  requestAnimationFrame(() => {
    const y = prices.getBoundingClientRect().top + scrollY - 76;
    scrollTo({ top: y, behavior });
  });
}

function backToSearch() {
  const y = find.getBoundingClientRect().top + scrollY - 140;
  scrollTo({ top: Math.max(0, y), behavior });
  q.focus({ preventScroll: true });
}

for (const chip of document.querySelectorAll('.chips--dark .chip')) {
  chip.addEventListener('click', () => openPrices(chip.textContent));
}

q.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const text = q.value.trim();
  openPrices(text === '' ? 'iPhone 11' : text);
});

document.getElementById('prices-bar').addEventListener('click', backToSearch);
nudgeAsk.addEventListener('click', backToSearch);
document.getElementById('nudge-back').addEventListener('click', () => {
  scrollTo({ top: prices.getBoundingClientRect().top + scrollY - 76, behavior });
});

document.getElementById('other').addEventListener('click', () => {
  prices.dataset.open = 'false';
  for (const c of document.querySelectorAll('.chip')) c.classList.remove('is-on');
  backToSearch();
});

// The reminder shows the total once services are ticked (sketch.js fills #total).
function syncNudge() {
  const total = document.getElementById('total');
  const picked = !total.hidden;
  nudgeAsk.hidden = picked;
  nudgeSum.hidden = !picked;
  if (picked) document.getElementById('nudge-total').textContent = document.getElementById('total-sum').textContent;
}
new MutationObserver(syncNudge).observe(document.getElementById('total'), {
  attributes: true,
  childList: true,
  subtree: true,
  characterData: true,
});

// Hidden while the search or the price block is visible, shown otherwise (after the first screen).
const seen = new Map();
const io = new IntersectionObserver((entries) => {
  for (const e of entries) seen.set(e.target, e.isIntersecting);
  const anyVisible = [...seen.values()].some(Boolean);
  nudge.classList.toggle('is-shown', !anyVisible);
});
io.observe(find);
io.observe(prices);
