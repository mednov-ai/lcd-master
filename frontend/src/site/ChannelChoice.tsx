import { useId } from 'react';
import { t, type MessageKey } from '../i18n';
import { CHANNELS, type Channel } from '../contact/links';

const LABELS: Record<Channel, MessageKey> = {
  PHONE: 'site.form.channelPhone',
  WHATSAPP: 'site.form.channelWhatsapp',
  TELEGRAM: 'site.form.channelTelegram',
};

interface ChannelChoiceProps {
  value: Channel | null;
  onChange: (value: Channel | null) => void;
}

/**
 * "How should we contact you" in the request form (specs/repair-requests): optional, nothing chosen at first,
 * a second press takes the choice back.
 */
export function ChannelChoice({ value, onChange }: ChannelChoiceProps) {
  const labelId = useId();
  return (
    <div className="field" role="group" aria-labelledby={labelId}>
      <span className="field__label" id={labelId}>
        {t('site.form.channel')}
      </span>
      <div className="book__channels">
        {CHANNELS.map((channel) => {
          const on = value === channel;
          return (
            <button
              key={channel}
              type="button"
              className={on ? 'cut is-on' : 'cut'}
              aria-pressed={on}
              onClick={() => onChange(on ? null : channel)}
            >
              {t(LABELS[channel])}
            </button>
          );
        })}
      </div>
    </div>
  );
}
