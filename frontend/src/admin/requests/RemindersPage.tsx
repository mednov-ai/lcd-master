import { Link } from 'react-router';
import { api, unwrap } from '../../api/client';
import { t } from '../../i18n';
import { formatDayTime, formatPhone, formatRub } from '../../track/format';
import { LcdLoader } from '../../ui/LcdLogo';
import { ContactButtons } from '../contact/ContactButtons';
import { templateBody, useContactData, type ContactData } from '../contact/contactData';
import type { Channel } from '../contact/contactLinks';
import { fillTemplate } from '../contact/template';
import { orderPath, type OrderRow } from '../orders/model';
import { useReloadOnReturn } from '../contact/useReloadOnReturn';
import { RequestContact } from './RequestContact';
import { reminderCount, useReminders } from './reminders';

function orderMessage(row: OrderRow, data: ContactData | undefined): string {
  const kind = row.status === 'AWAITING_APPROVAL' ? 'ORDER_APPROVAL' : 'ORDER_READY';
  const point = data?.points.find((p) => p.name === row.pointName);
  const total = row.totalRub > 0 ? formatRub(row.totalRub) : null;
  const values = {
    name: row.customerName,
    model: row.deviceName,
    number: row.number,
    total,
    address: point?.address,
  };
  return fillTemplate(templateBody(data, kind), values);
}

function OrderLine({ row }: { row: OrderRow }) {
  const data = useContactData();
  function send(channel: Channel) {
    const call = api.POST('/api/v1/admin/orders/{id}/contact', {
      params: { path: { id: row.id } },
      body: { channel },
      keepalive: true,
    });
    return unwrap(call);
  }
  return (
    <li className="adm-list__row adm-request">
      <span className="adm-list__main">
        <Link to={orderPath(row.id)}>{row.number}</Link> {row.customerName} · {row.deviceName}
      </span>
      <span className="adm-list__sub">
        {formatPhone(row.customerPhone)} · {formatDayTime(row.statusChangedAt)}
      </span>
      <ContactButtons
        phone={row.customerPhone}
        preferred={row.contactChannel}
        message={() => orderMessage(row, data)}
        send={send}
        onSent={() => {}}
      />
    </li>
  );
}

/** "Time to remind": who did not come, who waits without a contact, who refused "too expensive", whose device waits. */
export function RemindersPage() {
  const query = useReminders();
  useReloadOnReturn(query.reload);
  const data = query.data;
  return (
    <section className="adm-page">
      <h1 className="disp adm-title">{t('admin.requests.remindersTitle')}</h1>
      {query.showLoader && <LcdLoader />}
      {data && reminderCount(data) === 0 && <p className="muted">{t('admin.requests.remindersEmpty')}</p>}
      {data?.requests
        .filter((group) => group.items.length > 0)
        .map((group) => (
          <div key={group.kind} className="adm-group">
            <h2 className="adm-h2">{t(`admin.requests.reminderKinds.${group.kind}`)}</h2>
            <ul className="adm-list">
              {group.items.map((request) => (
                <li key={request.id} className="adm-list__row adm-request">
                  <span className="adm-list__main">
                    <b>{request.name ?? formatPhone(request.phone)}</b> {request.modelName}
                  </span>
                  <span className="adm-list__sub">
                    {formatPhone(request.phone)} ·{' '}
                    <Link to={`/admin/requests?status=${request.status}`}>{t('admin.requests.open')}</Link>
                  </span>
                  <RequestContact request={request} onChanged={query.reload} withPicker={false} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      {data?.orders
        .filter((group) => group.items.length > 0)
        .map((group) => (
          <div key={group.kind} className="adm-group">
            <h2 className="adm-h2">{t(`admin.requests.reminderKinds.${group.kind}`)}</h2>
            <ul className="adm-list">
              {group.items.map((row) => (
                <OrderLine key={row.id} row={row} />
              ))}
            </ul>
          </div>
        ))}
    </section>
  );
}
