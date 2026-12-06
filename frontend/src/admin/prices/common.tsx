import { useId, type ReactNode } from 'react';
import { NavLink } from 'react-router';
import { useQuery } from '../../api/hooks';
import { t } from '../../i18n';
import { TabBar } from '../../ui/TabBar';
import { plural } from '../../site/plural';
import { hasRole, useStaff } from '../auth/auth';
import { loadStats, PRICES_ROOT } from './catalogApi';
import './prices.css';

/** Every employee sees the catalog and the prices; only an administrator changes them (AGENTS.md, roles). */
export function useCanEdit(): boolean {
  return hasRole(useStaff(), 'ADMIN');
}

const TABS = [
  { to: PRICES_ROOT, label: 'admin.prices.tabs.catalog' },
  { to: `${PRICES_ROOT}/services`, label: 'admin.prices.tabs.services' },
  { to: `${PRICES_ROOT}/favorites`, label: 'admin.prices.tabs.favorites' },
] as const;

/** Title and tabs of the prices section; the demo banner is shown on every tab while demo prices are left. */
export function PricesFrame({ children }: { children: ReactNode }) {
  const canEdit = useCanEdit();
  return (
    <section className="adm-page">
      <h1 className="disp adm-title">{t('admin.prices.title')}</h1>
      <nav className="adm-tabs" aria-label={t('admin.prices.title')}>
        {TABS.map((tab) => (
          <NavLink key={tab.to} className="adm-tabs__item" to={tab.to} end={tab.to === PRICES_ROOT}>
            {t(tab.label)}
          </NavLink>
        ))}
        <TabBar />
      </nav>
      <DemoBanner />
      {!canEdit && <p className="adm-note">{t('admin.prices.readOnly')}</p>}
      {children}
    </section>
  );
}

/** "N demo prices left on the site": the administrator replaces them with real ones. */
export function DemoBanner() {
  const stats = useQuery(loadStats);
  const left = stats.data?.demoPrices ?? 0;
  if (left === 0) return null;
  return (
    <div className="adm-note adm-demo" role="status">
      <b>{plural('admin.prices.demoLeft', left)}</b>
      <span>{t('admin.prices.demoHint')}</span>
    </div>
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
