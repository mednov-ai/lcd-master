import { t } from '../i18n';
import { LcdLogo } from '../ui/LcdLogo';
import './home.css';

/** Public price page. The price finder itself comes from add-site-v1 (tasks 5.x); this is the frame. */
export function HomePage() {
  return (
    <>
      <header className="site-hd">
        <div className="wrap site-hd__row">
          <a className="site-hd__brand" href={import.meta.env.BASE_URL}>
            <LcdLogo play="hover" size={40} />
            <span className="disp site-hd__name">{t('brand.name')}</span>
          </a>
          <a className="site-hd__phone" href={t('site.phoneHref')}>
            {t('site.phone')}
          </a>
        </div>
      </header>
      <main className="wrap site-main">
        <h1 className="disp site-main__title">{t('site.stubTitle')}</h1>
        <p className="stub">{t('site.stubText')}</p>
      </main>
    </>
  );
}
