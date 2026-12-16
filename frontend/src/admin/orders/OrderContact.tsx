import { api, unwrap } from '../../api/client';
import { t } from '../../i18n';
import { ChannelPicker } from '../contact/ChannelPicker';
import { ContactButtons } from '../contact/ContactButtons';
import {
  ORDER_TEMPLATES,
  orderTemplate,
  orderValues,
  templateBody,
  useContactData,
  type TemplateKind,
} from '../contact/contactData';
import type { Channel } from '../contact/contactLinks';
import { fillTemplate } from '../contact/template';
import { StaleNote, useOrderAction, type PanelProps } from './actions';
import { isClosed, type OrderView } from './model';

/** Contact with the customer of an order: three templates to start from, chosen by the status (specs/client-contact). */
export function OrderContact({ order, onSaved, onRefresh }: PanelProps) {
  const data = useContactData();
  const action = useOrderAction(onSaved);
  const path = { params: { path: { id: order.id } } };

  function send(channel: Channel) {
    return unwrap(
      api.POST('/api/v1/admin/orders/{id}/contact', { ...path, body: { channel }, keepalive: true }),
    );
  }

  function message(choice?: string): string {
    const kind = (choice ?? orderTemplate(order.status)) as TemplateKind;
    return fillTemplate(templateBody(data, kind), orderValues(order));
  }

  async function prefer(channel: Channel | null) {
    const body = { channel, version: order.version };
    await action.act(() => unwrap(api.POST('/api/v1/admin/orders/{id}/contact-channel', { ...path, body })));
  }

  const choices = ORDER_TEMPLATES.map((kind) => ({ value: kind, label: t(`admin.templates.kinds.${kind}`) }));
  return (
    <div className="adm-order__contact adm-noprint">
      <ContactButtons
        key={order.status}
        phone={order.customer.phone}
        preferred={order.contactChannel}
        message={message}
        choices={choices}
        firstChoice={orderTemplate(order.status)}
        send={send}
        onSent={(saved) => onSaved(saved as OrderView)}
      />
      {!isClosed(order.status) && (
        <ChannelPicker value={order.contactChannel} onChange={(c) => void prefer(c)} disabled={action.busy} />
      )}
      <StaleNote action={action} onRefresh={onRefresh} />
    </div>
  );
}
