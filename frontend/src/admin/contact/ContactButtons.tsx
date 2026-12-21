import { useState } from 'react';
import { errorText } from '../../api/client';
import { t } from '../../i18n';
import { useToast } from '../../ui/Toast';
import { CHANNELS, contactLink, type Channel } from '../../contact/links';
import { MessageSheet, type TemplateChoice } from './MessageSheet';

interface Props {
  phone: string;
  preferred?: Channel | null;
  /**
   * The contact is the main step (a new request nobody answered): one button is filled even without a
   * preferred way, and that is the call.
   */
  lead?: boolean;
  /** The message by the template, ready when a messenger is pressed. */
  message: (choice?: string) => string;
  choices?: TemplateChoice[];
  firstChoice?: string;
  /** Tells the server about the contact; sent with keepalive, so it reaches it while the messenger opens. */
  send: (channel: Channel) => Promise<unknown>;
  onSent: (result: unknown) => void;
}

/**
 * Call, WhatsApp, Telegram (specs/client-contact). One tap sends the contact (a new request is taken) and
 * opens the call or the window with the text; the page never waits for the server before that.
 */
export function ContactButtons(props: Props) {
  const { phone, preferred, lead = false, message, choices, firstChoice, send, onSent } = props;
  const filled = preferred ?? (lead ? 'PHONE' : undefined);
  const { showError } = useToast();
  const [open, setOpen] = useState<Channel>();
  const [choice, setChoice] = useState(firstChoice);

  function contact(channel: Channel) {
    send(channel).then(onSent, (e: unknown) => showError(errorText(e)));
  }

  function press(channel: Channel) {
    contact(channel);
    if (channel !== 'PHONE') setOpen(channel);
  }

  return (
    <div className="adm-contact">
      <div className="adm-contact__row">
        {CHANNELS.map((channel) => {
          const classes = channel === filled ? 'btn cut' : 'btn cut btn--ghost';
          const label =
            channel === 'PHONE' ? t('admin.contact.call') : t(`admin.contact.channels.${channel}`);
          const title = channel === preferred ? t('admin.contact.preferredMark') : undefined;
          if (channel === 'PHONE') {
            return (
              <a
                key={channel}
                className={classes}
                href={contactLink(channel, phone)}
                title={title}
                onClick={() => press(channel)}
              >
                {label}
              </a>
            );
          }
          return (
            <button
              key={channel}
              type="button"
              className={classes}
              title={title}
              aria-expanded={open === channel}
              onClick={() => press(channel)}
            >
              {label}
            </button>
          );
        })}
      </div>
      {open && (
        <MessageSheet
          key={open}
          channel={open}
          phone={phone}
          initial={message(choice)}
          choices={choices}
          choice={choice}
          onChoice={setChoice}
          onClose={() => setOpen(undefined)}
        />
      )}
    </div>
  );
}
