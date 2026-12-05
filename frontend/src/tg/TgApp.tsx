import { t } from '../i18n';
import { LcdLogo } from '../ui/LcdLogo';

/** Placeholder of the lazy "tg" part; the real screens come with later tasks of add-repair-orders. */
export function TgApp() {
  return (
    <main className="wrap" style={{ padding: '40px 0', display: 'grid', gap: 16, justifyItems: 'start' }}>
      <LcdLogo size={56} />
      <h1 className="disp">{t('tg.title')}</h1>
      <p className="stub">{t('tg.stub')}</p>
    </main>
  );
}
