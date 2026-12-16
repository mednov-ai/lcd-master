import { useCallback } from 'react';
import { api, unwrap } from '../../api/client';
import { useQuery } from '../../api/hooks';
import { t } from '../../i18n';
import type { RequestView } from '../orders/model';
import { Pills, type Pill } from '../shell/Pills';
import { useNarrow } from '../shell/useNarrow';

export type RequestStatus = RequestView['status'];
export const REQUEST_STATUSES: RequestStatus[] = ['NEW', 'IN_PROGRESS', 'WAITING', 'DONE', 'CANCELLED'];

const ALL = 'ALL';
type Choice = RequestStatus | typeof ALL;

interface Props {
  status?: RequestStatus;
  /** Changes when the list loads again, so the numbers follow it. */
  version: unknown;
  onChange: (status?: RequestStatus) => void;
}

/** Pills with numbers on a phone (specs/admin-mobile), a select on a wide screen. */
export function RequestStatusFilter({ status, version, onChange }: Props) {
  const narrow = useNarrow();
  const load = useCallback(
    (signal: AbortSignal) => {
      if (!narrow) return Promise.resolve(undefined);
      return unwrap(api.GET('/api/v1/admin/requests/counts', { signal }));
    },
    // version is a dependency on purpose: a reloaded list asks for fresh numbers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [narrow, version],
  );
  const counts = useQuery(load).data?.byStatus;

  if (narrow) {
    const pills: Pill<Choice>[] = [{ value: ALL, label: t('admin.orders.all') }];
    for (const each of REQUEST_STATUSES) {
      pills.push({ value: each, label: t(`admin.requests.status.${each}`), count: counts?.[each] });
    }
    return (
      <Pills
        label="admin.requests.pills"
        pills={pills}
        value={status ?? ALL}
        onChange={(choice) => onChange(choice === ALL ? undefined : choice)}
      />
    );
  }

  return (
    <select
      className="adm-select cut"
      aria-label={t('admin.orders.status')}
      value={status ?? ''}
      onChange={(e) => onChange((e.target.value || undefined) as RequestStatus | undefined)}
    >
      <option value="">{t('admin.orders.allStatuses')}</option>
      {REQUEST_STATUSES.map((each) => (
        <option key={each} value={each}>
          {t(`admin.requests.status.${each}`)}
        </option>
      ))}
    </select>
  );
}
