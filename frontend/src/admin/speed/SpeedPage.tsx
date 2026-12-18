import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { api, unwrap } from '../../api/client';
import { useQuery } from '../../api/hooks';
import type { components } from '../../api/schema';
import { t } from '../../i18n';
import { formatDayTime } from '../../track/format';
import { LcdLoader } from '../../ui/LcdLogo';
import { formatShare, formatWait } from './duration';

type Speed = components['schemas']['ResponseSpeedView'];
type Period = Speed['period'];

const PERIODS: Period[] = ['DAY', 'WEEK', 'MONTH'];

export function useSpeed(period: Period) {
  const load = useCallback(
    (signal: AbortSignal) =>
      unwrap(api.GET('/api/v1/admin/requests/response-speed', { params: { query: { period } }, signal })),
    [period],
  );
  return useQuery(load);
}

function median(seconds: number | null | undefined): string {
  return seconds == null ? t('admin.speed.none') : formatWait(seconds);
}

function Totals({ speed }: { speed: Speed }) {
  return (
    <dl className="adm-kv">
      <dt>{t('admin.speed.median')}</dt>
      <dd>{median(speed.medianSeconds)}</dd>
      <dt>{t('admin.speed.inNorm', { norm: speed.normMinutes })}</dt>
      <dd>{formatShare(speed.inNormShare)}</dd>
      <dt>{t('admin.speed.total')}</dt>
      <dd>{speed.total}</dd>
      <dt>{t('admin.speed.unanswered')}</dt>
      <dd>{speed.unanswered}</dd>
    </dl>
  );
}

function Staff({ speed }: { speed: Speed }) {
  if (speed.staff.length === 0) return null;
  return (
    <>
      <h2 className="adm-h2">{t('admin.speed.staff')}</h2>
      <table className="adm-table">
        <thead>
          <tr>
            <th scope="col">{t('admin.speed.staff')}</th>
            <th scope="col">{t('admin.speed.requests')}</th>
            <th scope="col">{t('admin.speed.median')}</th>
          </tr>
        </thead>
        <tbody>
          {speed.staff.map((row) => (
            <tr key={row.id ?? row.name}>
              <td>{row.name}</td>
              <td>{row.requests}</td>
              <td>{median(row.medianSeconds)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function Slow({ speed }: { speed: Speed }) {
  return (
    <>
      <h2 className="adm-h2">{t('admin.speed.slow')}</h2>
      {speed.slow.length === 0 && <p className="muted">{t('admin.speed.slowEmpty')}</p>}
      <ul className="adm-list">
        {speed.slow.map((row) => (
          <li key={row.id} className="adm-list__row">
            <span className="adm-list__main">
              <b>{formatWait(row.waitedSeconds)}</b> {row.modelName ?? t('admin.speed.noModel')}
            </span>
            <span className="adm-list__sub">
              {formatDayTime(row.createdAt)}
              {row.byName && <> · {row.byName}</>}
              {row.channel && <> · {t(`admin.contact.channels.${row.channel}`)}</>} ·{' '}
              <Link to="/admin/requests">{t('admin.requests.open')}</Link>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

/** How fast employees answer requests: the median, the share within the norm, by employee (specs/response-speed). */
export function SpeedPage() {
  const [period, setPeriod] = useState<Period>('WEEK');
  const query = useSpeed(period);
  const speed = query.data;
  return (
    <section className="adm-page">
      <h1 className="disp adm-title">{t('admin.speed.title')}</h1>
      <div className="adm-tabs" role="tablist">
        {PERIODS.map((p) => (
          <button
            key={p}
            type="button"
            role="tab"
            aria-selected={p === period}
            className={p === period ? 'btn cut' : 'btn btn--ghost cut'}
            onClick={() => setPeriod(p)}
          >
            {t(`admin.speed.periods.${p}`)}
          </button>
        ))}
      </div>
      {query.showLoader && <LcdLoader />}
      {speed && (
        <>
          <Totals speed={speed} />
          <Staff speed={speed} />
          <Slow speed={speed} />
        </>
      )}
    </section>
  );
}

/**
 * One line above the requests for the administrator: the week at a glance, a link to the report. Hidden until
 * there is a median: manual requests count in the total but not in the median.
 */
export function SpeedWidget() {
  const speed = useSpeed('WEEK').data;
  if (!speed || speed.medianSeconds == null) return null;
  const text = t('admin.speed.widget', {
    median: median(speed.medianSeconds),
    norm: speed.normMinutes,
    share: formatShare(speed.inNormShare),
  });
  return (
    <Link className="adm-waiting cut" to="/admin/speed">
      {text}
    </Link>
  );
}
