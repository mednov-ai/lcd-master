import { t } from '../../i18n';
import { THEME_CHOICES, useThemeChoice, type ThemeChoice } from './theme';
import './theme-switch.css';

/** Own icons, drawn with the text colour: a sun, a moon and a half-filled circle for "as the system". */
function Icon({ choice }: { choice: ThemeChoice }) {
  if (choice === 'light') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="4.5" fill="currentColor" />
        <path
          d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (choice === 'dark') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor" />
    </svg>
  );
}

/**
 * Light / dark / auto for this device (specs/admin-theme). Compact: icons only, for the admin header;
 * otherwise icons with words, for the "Theme" line of "More" on a phone.
 */
export function ThemeSwitch({ compact = false }: { compact?: boolean }) {
  const [current, choose] = useThemeChoice();
  return (
    <div
      className={compact ? 'adm-theme adm-theme--compact' : 'adm-theme'}
      role="group"
      aria-label={t('admin.theme.title')}
    >
      {THEME_CHOICES.map((choice) => (
        <button
          key={choice}
          type="button"
          className="adm-theme__opt"
          aria-pressed={current === choice}
          aria-label={compact ? t(`admin.theme.${choice}`) : undefined}
          title={compact ? t(`admin.theme.${choice}`) : undefined}
          onClick={() => choose(choice)}
        >
          <Icon choice={choice} />
          {!compact && <span>{t(`admin.theme.${choice}`)}</span>}
        </button>
      ))}
    </div>
  );
}
