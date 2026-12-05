import { t } from '../i18n';
import { LcdLogo } from '../ui/LcdLogo';

/** Placeholder of the lazy "admin" part; the real screens come with later tasks of add-repair-orders. */
export function AdminApp() {
  return (
    <main className="wrap" style={{ padding: '40px 0', display: 'grid', gap: 16, justifyItems: 'start' }}>
      <LcdLogo size={56} />
      <h1 className="disp">{t('admin.title')}</h1>
      <p className="stub">{t('admin.stub')}</p>
    </main>
  );
}
