import { useCallback, useState, type FormEvent } from 'react';
import { api, unwrap } from '../../api/client';
import { useQuery, useSubmit } from '../../api/hooks';
import type { components } from '../../api/schema';
import { t } from '../../i18n';
import { formatDayTime } from '../../track/format';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { LcdLoader } from '../../ui/LcdLogo';

type RequestEvent = components['schemas']['RequestEventView'];

/** Notes and status changes of a request, newest first, with a field for a new note. */
export function RequestHistory({ requestId }: { requestId: string }) {
  const load = useCallback(
    (signal: AbortSignal) =>
      unwrap(api.GET('/api/v1/admin/requests/{id}/events', { params: { path: { id: requestId } }, signal })),
    [requestId],
  );
  const query = useQuery(load);
  const submit = useSubmit();
  const [text, setText] = useState('');
  const [added, setAdded] = useState<RequestEvent[]>();
  const events = added ?? query.data ?? [];

  async function note(event: FormEvent) {
    event.preventDefault();
    const params = { path: { id: requestId } };
    const saved = await submit.run(() =>
      unwrap(api.POST('/api/v1/admin/requests/{id}/notes', { params, body: { text } })),
    );
    if (!saved) return;
    setAdded(saved);
    setText('');
  }

  return (
    <div className="adm-history">
      <form className="adm-row" onSubmit={note}>
        <Field
          label={t('admin.requests.note')}
          placeholder={t('admin.requests.noteHint')}
          value={text}
          maxLength={500}
          onChange={(e) => setText(e.target.value)}
          error={submit.fieldErrors.text}
          required
        />
        <Button type="submit" variant="dark" busy={submit.busy}>
          {t('admin.requests.addNote')}
        </Button>
      </form>
      {query.showLoader && <LcdLoader />}
      {query.data && events.length === 0 && <p className="muted">{t('admin.requests.historyEmpty')}</p>}
      <ul className="adm-history__list">
        {events.map((item) => (
          <li key={item.id}>
            <span className="muted adm-small">
              {item.authorName}, {formatDayTime(item.createdAt)}
            </span>{' '}
            {item.text}
          </li>
        ))}
      </ul>
    </div>
  );
}
