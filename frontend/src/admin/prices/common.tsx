import { useId, type ReactNode } from 'react';
import { NavLink } from 'react-router';
import { t } from '../../i18n';
import { TabBar } from '../../ui/TabBar';
import { hasRole, useStaff } from '../auth/auth';
import { PRICES_ROOT } from './catalogApi';
import { useNarrow } from '../shell/useNarrow';
import './prices.css';

/** Every employee sees the catalog and the prices; only an administrator changes them (AGENTS.md, roles). */
export function useCanEdit(): boolean {
  return hasRole(useStaff(), 'ADMIN');
}

const TABS = [
  { to: PRICES_ROOT, label: 'admin.prices.tabs.catalog' },
  { to: `${PRICES_ROOT}/services`, label: 'admin.prices.tabs.services' },
  { to: `${PRICES_ROOT}/favorites`, label: 'admin.prices.tabs.favorites' },
  { to: `${PRICES_ROOT}/search`, label: 'admin.prices.tabs.search' },
  { to: `${PRICES_ROOT}/sheet`, label: 'admin.prices.tabs.sheet', adminOnly: true },
] as const;

interface FrameProps {
  /** The page holds a table that may leave the page column on a wide screen. */
  wide?: boolean;
  children: ReactNode;
}

/** Title and tabs of the prices section. */
export function PricesFrame({ wide = false, children }: FrameProps) {
  const canEdit = useCanEdit();
  // The .xlsx sheet is for a computer (specs/admin-mobile): a phone has no tab for it.
  const narrow = useNarrow();
  const tabs = TABS.filter(
    (tab) => (canEdit || !('adminOnly' in tab)) && !(narrow && tab.to.endsWith('/sheet')),
  );
  return (
    <section className={wide ? 'adm-page adm-page--wide' : 'adm-page'}>
      <h1 className="disp adm-title">{t('admin.prices.title')}</h1>
      <nav className="adm-tabs" aria-label={t('admin.prices.title')}>
        {tabs.map((tab) => (
          <NavLink key={tab.to} className="adm-tabs__item" to={tab.to} end={tab.to === PRICES_ROOT}>
            {t(tab.label)}
          </NavLink>
        ))}
        <TabBar />
      </nav>
      {!canEdit && <p className="adm-note">{t('admin.prices.readOnly')}</p>}
      {children}
    </section>
  );
}

interface CheckProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function Check({ label, checked, onChange, disabled }: CheckProps) {
  const id = useId();
  return (
    <label className="adm-check" htmlFor={id}>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}

/** "Not on the site" mark of a hidden brand, model or service. */
export function HiddenChip({ hidden }: { hidden: boolean }) {
  if (!hidden) return null;
  return <span className="adm-chip adm-chip--dark">{t('admin.prices.hidden')}</span>;
}
