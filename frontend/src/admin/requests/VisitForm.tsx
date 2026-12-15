import { useState, type FormEvent } from 'react';
import { api, unwrap } from '../../api/client';
import { useQuery, useSubmit } from '../../api/hooks';
import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { loadPoints, type RequestView } from '../orders/model';
import { defaultVisit, fromLocalInput } from './requestTime';

interface Props {
  request: RequestView;
  onDone: () => void;
  onCancel: () => void;
}

/** "Waiting for the customer": the day, the time and the point agreed on the call; also moves a visit. */
export function VisitForm({ request, onDone, onCancel }: Props) {
  const points = useQuery(loadPoints);
  const submit = useSubmit();
  const [when, setWhen] = useState(() => defaultVisit(request.visitAt));
  const [chosen, setChosen] = useState(request.visitPointId ?? '');
  const pointId = chosen || points.data?.[0]?.id || '';

  async function save(event: FormEvent) {
    event.preventDefault();
    const path = { params: { path: { id: request.id } } };
    const body = { version: request.version, visitAt: fromLocalInput(when) ?? '', pointId };
    const saved = await submit.run(() =>
      unwrap(api.POST('/api/v1/admin/requests/{id}/visit', { ...path, body })),
    );
    if (saved) onDone();
  }

  return (
    <form className="adm-form adm-edit" onSubmit={save} aria-label={t('admin.requests.visitTitle')}>
      <div className="adm-row">
        <Field
          label={t('admin.requests.visitAt')}
          type="datetime-local"
          value={when}
          onChange={(e) => setWhen(e.target.value)}
          error={submit.fieldErrors.visitAt}
          required
        />
        <label className="field">
          <span className="field__label">{t('admin.requests.point')}</span>
          <select className="adm-select cut" value={pointId} onChange={(e) => setChosen(e.target.value)}>
            {(points.data ?? []).map((point) => (
              <option key={point.id} value={point.id}>
                {point.name}
              </option>
            ))}
          </select>
          {submit.fieldErrors.pointId && (
            <span className="field__error" role="alert">
              {submit.fieldErrors.pointId}
            </span>
          )}
        </label>
        <Button type="submit" busy={submit.busy} disabled={!pointId}>
          {t('admin.requests.save')}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          {t('admin.requests.close')}
        </Button>
      </div>
      {submit.stale && <p className="adm-note">{t('error.stale')}</p>}
    </form>
  );
}
