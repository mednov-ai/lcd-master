import { Link } from 'react-router';
import { t } from '../i18n';
import { LcdLoader, LcdLogo } from '../ui/LcdLogo';
import { useDelayed } from '../ui/useDelayed';
import './route-states.css';

/** Shown while a lazy part of the app loads; appears only if loading is slower than ~300 ms. */
export function RouteLoading() {
  const shown = useDelayed(true);
  if (!shown) return null;
  return <LcdLoader fullscreen />;
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <main className="route-msg wrap">
      <LcdLogo size={72} />
      <h1 className="disp route-msg__title">{title}</h1>
      <p className="muted">{text}</p>
      <Link className="btn btn--dark cut" to="/">
        {t('common.toHome')}
      </Link>
    </main>
  );
}

export function NotFound() {
  return <Message title={t('error.notFoundTitle')} text={t('error.notFoundText')} />;
}

export function RouteError() {
  return <Message title={t('error.crashTitle')} text={t('error.crashText')} />;
}
