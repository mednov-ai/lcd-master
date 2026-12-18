import { useEffect, useRef, type ReactNode } from 'react';
import { NavLink, Outlet } from 'react-router';
import { t } from '../../i18n';
import { TabBar } from '../../ui/TabBar';
import { LcdLogo } from '../../ui/LcdLogo';
import { hasRole, useAuth, useStaff, type Role } from '../auth/auth';
import { allowed, SECTIONS } from './access';
import { PasskeyOffer } from '../security/PasskeyOffer';
import { BottomBar } from './BottomBar';
import { useTyping } from './useTyping';
import { ThemeSwitch } from '../theme/ThemeSwitch';

const ADMIN_ROOT = '/admin';

function link(path: string): string {
  return path ? `${ADMIN_ROOT}/${path}` : ADMIN_ROOT;
}

/**
 * Keeps --adm-hd-h equal to the height of the admin header: the service names of the price grid stick right
 * under it. It changes only when the header itself does (the menu wraps on a phone), never on a scroll.
 */
function useHeaderHeight() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const header = ref.current;
    if (!header) return;
    const root = document.documentElement;
    const set = () => root.style.setProperty('--adm-hd-h', `${header.offsetHeight}px`);
    set();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(set);
    observer.observe(header);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--adm-hd-h');
    };
  }, []);
  return ref;
}

/** Frame of every admin page: the menu shows only sections the employee's roles open. */
export function Shell() {
  const typing = useTyping();
  const staff = useStaff();
  const { logout } = useAuth();
  const sections = SECTIONS.filter((section) => allowed(staff.roles, section));
  const headerRef = useHeaderHeight();
  return (
    <div className={typing ? 'adm adm--typing' : 'adm'}>
      <header className="adm-hd" ref={headerRef}>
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
            <ThemeSwitch compact />
            {/* A full page load: the site is another part of the app, and its prices are fetched anew. */}
            <a className="adm-hd__site" href={import.meta.env.BASE_URL}>
              {t('admin.menu.site')}
            </a>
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
      <BottomBar />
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
