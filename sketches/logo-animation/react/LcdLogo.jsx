import './LcdLogo.css';

/**
 * Эмблема LCD-Master с анимацией «наполнение»: буквы загораются L → LC → LCD, затем гаснут.
 * Используется вместо стандартного спиннера.
 *
 * Контуры взяты из sketches/logo/lcd-master.svg (слои «Кольцо», «L», «C», «D»).
 * Если логотип обновится, скопировать новые пути из этого файла.
 *
 * @param {'loop'|'hover'|'none'} play     loop — всегда, hover — при наведении, none — статично
 * @param {boolean} onDark                       светлые буквы для тёмного фона
 * @param {number|string} size                   ширина в px или CSS-единицах
 */
const RING = 'M50 -25 C74 -46 101 -56 132 -56 S190 -46 214 -25 H170 Q132 -38 94 -25 Z';

export function LcdLogo({ play = 'loop', onDark = false, size = 48, label = 'LCD-Master' }) {
  const cls = [
    'lcd',
    play === 'loop' && 'lcd--animate',
    play === 'hover' && 'lcd--hover',
    onDark && 'lcd--on-dark',
  ].filter(Boolean).join(' ');

  return (
    <svg className={cls} style={{ width: size, height: 'auto' }} viewBox="-12 -62 288 306" role="img" aria-label={label}>
      <g className="lcd__ring">
        <path d={RING} />
        <path d={RING} transform="rotate(120 132 82)" />
        <path d={RING} transform="rotate(-120 132 82)" />
      </g>
      <path className="lcd__ltr lcd__ltr--L" d="M0 0 H29 L132 188 L160 137 H188 L132 239 Z" />
      <path className="lcd__ltr lcd__ltr--C" d="M57 0 H113 L127 25 H99 L134 89 H162 L176 114 H120 Z" />
      <path className="lcd__ltr lcd__ltr--D" d="M141 0 H264 L201 114 L168 53 H195 L201 64 L222 25 H155 Z" />
    </svg>
  );
}

/** Замена стандартного спиннера: эмблема + подпись. */
export function LcdLoader({ text = 'Загружаем…', size = 96, fullscreen = false }) {
  return (
    <div className={fullscreen ? 'lcd-loader lcd-loader--fullscreen' : 'lcd-loader'} role="status" aria-live="polite">
      <LcdLogo size={size} label="Загрузка" />
      {text && <span className="lcd-loader__text">{text}</span>}
    </div>
  );
}
