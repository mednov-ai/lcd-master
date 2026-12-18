import { Link } from 'react-router';
import { t, type MessageKey } from '../../i18n';
import { hasRole, useAuth, useStaff } from '../auth/auth';
import { allowed, SECTIONS } from './access';
import { ThemeSwitch } from '../theme/ThemeSwitch';

interface Line {
  to: string;
  label: MessageKey;
}

/** Sections of the administrator that the bottom bar has no room for; staff gets only what its roles open. */
const ADMIN_LINES: Line[] = [
  { to: 'staff', label: 'admin.menu.staff' },
  { to: 'templates', label: 'admin.menu.templates' },
  { to: 'speed', label: 'admin.menu.speed' },
  { to: 'prices/services', label: 'admin.more.catalog' },
];

function Row({ to, label }: Line) {
  return (
    <li>
      <Link className="adm-more__row" to={`/admin/${to}`}>
        {t(label)}
      </Link>
    </li>
  );
}

/** "More" of the phone view: the account, security and what is needed rarely (specs/admin-mobile). */
export function MorePage() {
  const staff = useStaff();
  const { logout } = useAuth();
  const sellers = SECTIONS.find((section) => section.path === 'requests/reminders');
  const reminders = sellers !== undefined && allowed(staff.roles, sellers);
  return (
    <section className="adm-page">
      <h1 className="disp adm-title">{t('admin.more.title')}</h1>
      <div className="adm-more__card cut">
        <b>{staff.name}</b>
        <span className="muted">{staff.roles.map((role) => t(`admin.roles.${role}`)).join(' · ')}</span>
      </div>
      <ul className="adm-more">
        <Row to="security" label="admin.menu.security" />
        {reminders && <Row to="requests/reminders" label="admin.menu.reminders" />}
      </ul>
      {hasRole(staff, 'ADMIN') && (
        <>
          <h2 className="adm-h2">{t('admin.more.admin')}</h2>
          <ul className="adm-more">
            {ADMIN_LINES.map((line) => (
              <Row key={line.to} {...line} />
            ))}
          </ul>
        </>
      )}
      <ul className="adm-more">
        <li className="adm-more__theme">
          <span>{t('admin.theme.title')}</span>
          <ThemeSwitch />
        </li>
        <li>
          {/* A full page load: the site is another part of the app. */}
          <a className="adm-more__row" href={import.meta.env.BASE_URL}>
            {t('admin.more.site')}
          </a>
        </li>
        <li>
          <button type="button" className="adm-more__row" onClick={() => void logout()}>
            {t('admin.more.logout')}
          </button>
        </li>
      </ul>
    </section>
  );
}
