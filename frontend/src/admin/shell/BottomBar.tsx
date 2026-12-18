import { Link, useLocation } from 'react-router';
import { t } from '../../i18n';
import { hasRole, useStaff } from '../auth/auth';
import { useWaiting } from '../requests/WaitingWidget';
import { BarIcon } from './BarIcon';
import { barItems, isCurrent, type BarItem } from './bar';

const ADMIN = '/admin';

function href(item: BarItem): string {
  if (item.to.startsWith('?')) return ADMIN + item.to;
  return item.to ? `${ADMIN}/${item.to}` : ADMIN;
}

/** Path under /admin without the leading slash: "" for the order list, "prices/models/7" for a model. */
function adminPath(pathname: string): string {
  const at = pathname.indexOf(ADMIN);
  const rest = at < 0 ? '' : pathname.slice(at + ADMIN.length);
  return rest.replace(/^\/+|\/+$/g, '');
}

/** Navigation of the phone view (specs/admin-mobile): hidden by CSS above 640 px, where the header menu is. */
export function BottomBar() {
  const staff = useStaff();
  const location = useLocation();
  const seller = hasRole(staff, 'ADMIN', 'SELLER');
  const waiting = useWaiting(seller)?.waiting.count ?? 0;
  const path = adminPath(location.pathname);
  return (
    <nav className="adm-bar" aria-label={t('admin.menu.bar')}>
      {barItems(staff.roles).map((item) => {
        const current = isCurrent(item, path, location.search);
        const classes = ['adm-bar__item'];
        if (item.center) classes.push('adm-bar__center');
        return (
          <Link
            key={item.label}
            className={classes.join(' ')}
            to={href(item)}
            aria-current={current ? 'page' : undefined}
          >
            <span className="adm-bar__icon">
              <BarIcon name={item.icon} />
            </span>
            <span className="adm-bar__label">{t(item.label)}</span>
            {/* After the label, so the name reads "Requests 3"; the grid puts it on the corner of the icon. */}
            {item.waiting && waiting > 0 && <span className="adm-bar__count">{waiting}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
