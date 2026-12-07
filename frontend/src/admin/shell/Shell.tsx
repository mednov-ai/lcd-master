import type { ReactNode } from 'react';
import { NavLink, Outlet } from 'react-router';
import { t } from '../../i18n';
import { TabBar } from '../../ui/TabBar';
import { LcdLogo } from '../../ui/LcdLogo';
import { hasRole, useAuth, useStaff, type Role } from '../auth/auth';
import { allowed, SECTIONS } from './access';
import { PasskeyOffer } from '../security/PasskeyOffer';

const ADMIN_ROOT = '/admin';

function link(path: string): string {
  return path ? `${ADMIN_ROOT}/${path}` : ADMIN_ROOT;
}

/** Frame of every admin page: the menu shows only sections the employee's roles open. */
export function Shell() {
  const staff = useStaff();
  const { logout } = useAuth();
  const sections = SECTIONS.filter((section) => allowed(staff.roles, section));
  return (
    <div className="adm">
      <header className="adm-hd">
        <div className="adm-hd__row">
          <NavLink className="adm-hd__brand" to={ADMIN_ROOT} end>
            <LcdLogo play="hover" size={32} />
          </NavLink>
          <nav className="adm-nav" aria-label={t('admin.title')}>
            {sections.map((section) => (
              <NavLink
                key={section.path}
                className="adm-nav__item"
                to={link(section.path)}
                end={!section.path.startsWith('prices')}
              >
                {t(section.label)}
              </NavLink>
            ))}
            <TabBar />
          </nav>
          <div className="adm-hd__me">
            <span className="adm-hd__name">{staff.name}</span>
            <button type="button" className="adm-hd__logout" onClick={() => void logout()}>
              {t('admin.menu.logout')}
            </button>
          </div>
        </div>
      </header>
      <main className="adm-main">
        <PasskeyOffer />
        <Outlet />
      </main>
    </div>
  );
}

export function NoAccess() {
  return (
    <section className="adm-page adm-empty">
      <h1 className="disp adm-title">{t('admin.noAccess.title')}</h1>
      <p className="muted">{t('admin.noAccess.text')}</p>
    </section>
  );
}

/** Direct link to a section of other roles: "No access" instead of an empty page. */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const staff = useStaff();
  if (!hasRole(staff, ...roles)) return <NoAccess />;
  return children;
}
