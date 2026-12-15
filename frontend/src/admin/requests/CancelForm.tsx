import { useState, type FormEvent } from 'react';
import { api, unwrap } from '../../api/client';
import { useSubmit } from '../../api/hooks';
import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import type { RequestView } from '../orders/model';

export type CancelReason = NonNullable<RequestView['cancelReason']>;

export const REASONS: CancelReason[] = ['NO_ANSWER', 'TOO_EXPENSIVE', 'CHANGED_MIND', 'SPAM', 'OTHER'];

interface Props {
  request: RequestView;
  onDone: () => void;
  onCancel: () => void;
}

/** Refusal with a reason from the list; "Other" needs a comment (the server checks it too). */
export function CancelForm({ request, onDone, onCancel }: Props) {
  const submit = useSubmit();
  const [reason, setReason] = useState<CancelReason>('NO_ANSWER');
  const [comment, setComment] = useState('');

  async function save(event: FormEvent) {
    event.preventDefault();
    const path = { params: { path: { id: request.id } } };
    const body = { version: request.version, reason, comment: comment.trim() || null };
    const saved = await submit.run(() =>
      unwrap(api.POST('/api/v1/admin/requests/{id}/cancel', { ...path, body })),
    );
    if (saved) onDone();
  }

  return (
    <form className="adm-form adm-edit" onSubmit={save} aria-label={t('admin.requests.refuseTitle')}>
      <div className="adm-row">
        <label className="field">
          <span className="field__label">{t('admin.requests.reason')}</span>
          <select
            className="adm-select cut"
            value={reason}
            onChange={(e) => setReason(e.target.value as CancelReason)}
          >
            {REASONS.map((r) => (
              <option key={r} value={r}>
                {t(`admin.requests.reasons.${r}`)}
              </option>
            ))}
          </select>
        </label>
        <Field
          label={t('admin.requests.comment')}
          hint={reason === 'OTHER' ? t('admin.requests.commentRequired') : undefined}
          value={comment}
          maxLength={500}
          onChange={(e) => setComment(e.target.value)}
          error={submit.fieldErrors.comment}
          required={reason === 'OTHER'}
        />
        <Button type="submit" busy={submit.busy}>
          {t('admin.requests.refuse')}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          {t('admin.requests.close')}
        </Button>
      </div>
      {submit.stale && <p className="adm-note">{t('error.stale')}</p>}
    </form>
  );
}
