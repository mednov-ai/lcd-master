import { useState, type FormEvent } from 'react';
import { api, unwrap } from '../../api/client';
import type { components } from '../../api/schema';
import { t, type MessageKey } from '../../i18n';
import { formatDayTime } from '../../track/format';
import { Button } from '../../ui/Button';
import { TextArea } from '../../ui/Field';
import { useOrderAction, type PanelProps } from './actions';
import { statusKey } from './model';

type OrderEvent = components['schemas']['OrderEventView'];

function eventText(event: OrderEvent): string {
  const key: MessageKey = `admin.event.${event.type}`;
  if (event.statusTo && event.statusFrom) {
    return t('admin.event.move', { from: t(statusKey(event.statusFrom)), to: t(statusKey(event.statusTo)) });
  }
  if (event.channel) return `${t(key)} · ${t(`admin.contact.channels.${event.channel}`)}`;
  return t(key);
}

/** Everything that happened to the order, newest last; comments stay staff-only, issued orders included. */
export function HistoryPanel({ order, onSaved }: PanelProps) {
  const action = useOrderAction(onSaved);
  const [text, setText] = useState('');

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const path = { params: { path: { id: order.id } } };
    const done = await action.act(() =>
      unwrap(api.POST('/api/v1/admin/orders/{id}/comments', { ...path, body: { text } })),
    );
    if (done) setText('');
  }

  return (
    <section className="adm-section">
      <h2 className="disp adm-h2">{t('admin.order.historyTitle')}</h2>
      <ol className="adm-history">
        {order.history.map((event, index) => (
          <li key={index}>
            <span className="adm-history__when">
              {formatDayTime(event.createdAt)}
              {event.staffName && <> · {event.staffName}</>}
            </span>
            <span>{eventText(event)}</span>
            {event.comment && <span className="adm-history__comment">{event.comment}</span>}
          </li>
        ))}
      </ol>
      <form className="adm-form" onSubmit={onSubmit}>
        <TextArea
          label={t('admin.order.commentAdd')}
          hint={t('admin.order.commentHint')}
          value={text}
          onChange={(e) => setText(e.target.value)}
          error={action.fieldErrors.text}
          rows={2}
        />
        <div>
          <Button type="submit" variant="dark" busy={action.busy} disabled={!text.trim()}>
            {t('admin.order.commentButton')}
          </Button>
        </div>
      </form>
    </section>
  );
}
