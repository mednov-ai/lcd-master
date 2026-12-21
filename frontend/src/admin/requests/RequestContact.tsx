import { api, unwrap } from '../../api/client';
import { useSubmit } from '../../api/hooks';
import { t } from '../../i18n';
import { ChannelPicker } from '../contact/ChannelPicker';
import { ContactButtons } from '../contact/ContactButtons';
import { requestValues, templateBody, useContactData } from '../contact/contactData';
import type { Channel } from '../../contact/links';
import { fillTemplate } from '../contact/template';
import type { RequestView } from '../orders/model';

interface Props {
  request: RequestView;
  /** The preferred way was saved: load the list again. */
  onChanged: () => void;
  /** The server answered the contact; the card shows it in place, the list reloads on return to the tab. */
  onContacted?: (request: RequestView) => void;
  /** The list shows only the buttons; the preferred way is chosen in the card. */
  withPicker?: boolean;
}

/** Contact buttons of a request: a tap on a new one takes it for this employee (specs/client-contact). */
export function RequestContact({ request, onChanged, onContacted, withPicker = true }: Props) {
  const data = useContactData();
  const path = { params: { path: { id: request.id } } };

  function send(channel: Channel) {
    return unwrap(
      api.POST('/api/v1/admin/requests/{id}/contact', { ...path, body: { channel }, keepalive: true }),
    );
  }

  function message(): string {
    return fillTemplate(templateBody(data, 'REQUEST'), requestValues(request, data?.points ?? []));
  }

  const open = request.status !== 'DONE';
  return (
    <div className="adm-request__contact">
      <ContactButtons
        phone={request.phone}
        preferred={request.contactChannel}
        lead={request.status === 'NEW'}
        message={message}
        send={send}
        onSent={(saved) => onContacted?.(saved as RequestView)}
      />
      {withPicker && open && <RequestChannel request={request} onChanged={onChanged} />}
    </div>
  );
}

/** The preferred way to contact the customer, saved with the version of the request. */
export function RequestChannel({ request, onChanged }: { request: RequestView; onChanged: () => void }) {
  const submit = useSubmit();

  async function prefer(channel: Channel | null) {
    const path = { params: { path: { id: request.id } } };
    const body = { channel, version: request.version };
    const saved = await submit.run(() =>
      unwrap(api.POST('/api/v1/admin/requests/{id}/contact-channel', { ...path, body })),
    );
    if (saved) onChanged();
  }

  return (
    <>
      <ChannelPicker value={request.contactChannel} onChange={(c) => void prefer(c)} disabled={submit.busy} />
      {submit.stale && <p className="muted">{t('error.stale')}</p>}
    </>
  );
}
