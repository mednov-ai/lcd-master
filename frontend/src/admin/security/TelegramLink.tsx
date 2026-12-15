import { useEffect, useState } from 'react';
import { api, unwrap } from '../../api/client';
import { useQuery, useSubmit } from '../../api/hooks';
import type { components } from '../../api/schema';
import { t } from '../../i18n';
import { formatDayTime } from '../../track/format';
import { Button } from '../../ui/Button';
import { useToast } from '../../ui/Toast';
import { hasRole, useStaff } from '../auth/auth';
import { QrCode } from '../receipt/qr';

type Link = components['schemas']['StaffTelegramLink'];

/** While a link is shown the status is asked again this often, so "linked" appears by itself. */
export const LINK_POLL_MS = 3000;

const loadStatus = (signal: AbortSignal) => unwrap(api.GET('/api/v1/admin/telegram/me', { signal }));

function LinkBox({ link }: { link: Link }) {
  return (
    <div className="adm-tg-link">
      <QrCode text={link.url} label={t('admin.telegram.qr')} />
      <div>
        <p>{t('admin.telegram.scan')}</p>
        <a className="btn btn--ghost cut" href={link.url} target="_blank" rel="noreferrer">
          {t('admin.telegram.open')}
        </a>
        <p className="muted adm-small">
          {t('admin.telegram.until', { time: formatDayTime(link.expiresAt) })}
        </p>
      </div>
    </div>
  );
}

/**
 * The employee's own Telegram for repair requests (specs/telegram-bot): a one-time link with a QR code,
 * the status and "Unlink". Only sellers and administrators get requests; without the bot the block is hidden.
 */
export function TelegramLink() {
  const staff = useStaff();
  const allowed = hasRole(staff, 'ADMIN', 'SELLER');
  if (!allowed) return null;
  return <TelegramBlock />;
}

function TelegramBlock() {
  const { showMessage } = useToast();
  const query = useQuery(loadStatus);
  const submit = useSubmit();
  const [link, setLink] = useState<Link>();
  const status = query.data;
  const linked = status?.linked ?? false;
  const reload = query.reload;

  useEffect(() => {
    if (!link || linked) return;
    const timer = window.setInterval(reload, LINK_POLL_MS);
    return () => window.clearInterval(timer);
  }, [link, linked, reload]);

  if (!status?.available) return null;

  async function issue() {
    const issued = await submit.run(() => unwrap(api.POST('/api/v1/admin/telegram/me/link')));
    if (issued) setLink(issued);
  }

  async function unlink() {
    const done = await submit.run(async () => {
      await unwrap(api.DELETE('/api/v1/admin/telegram/me'));
      return true;
    });
    if (!done) return;
    setLink(undefined);
    showMessage(t('admin.telegram.unlinked'));
    reload();
  }

  return (
    <section className="adm-section">
      <h2 className="disp adm-h2">{t('admin.telegram.title')}</h2>
      <p className="muted">{t('admin.telegram.text')}</p>
      {linked ? (
        <div className="adm-row">
          <span>
            {t('admin.telegram.linked', { date: status.linkedAt ? formatDayTime(status.linkedAt) : '' })}
          </span>
          <Button variant="ghost" busy={submit.busy} onClick={() => void unlink()}>
            {t('admin.telegram.unlink')}
          </Button>
        </div>
      ) : (
        <>
          <p>{t('admin.telegram.notLinked')}</p>
          {link ? (
            <LinkBox link={link} />
          ) : (
            <div className="adm-row">
              <Button busy={submit.busy} onClick={() => void issue()}>
                {t('admin.telegram.connect')}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
