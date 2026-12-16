import { t } from '../../i18n';
import { CHANNELS, type Channel } from '../../contact/links';

interface Props {
  value: Channel | null | undefined;
  onChange: (channel: Channel | null) => void;
  disabled?: boolean;
}

/** The way the customer prefers; its button is marked wherever the contact buttons are. */
export function ChannelPicker({ value, onChange, disabled }: Props) {
  return (
    <label className="field adm-channel">
      <span className="field__label">{t('admin.contact.preferred')}</span>
      <select
        className="adm-select cut"
        value={value ?? ''}
        disabled={disabled}
        onChange={(e) => onChange((e.target.value || null) as Channel | null)}
      >
        <option value="">{t('admin.contact.notSet')}</option>
        {CHANNELS.map((channel) => (
          <option key={channel} value={channel}>
            {t(`admin.contact.channels.${channel}`)}
          </option>
        ))}
      </select>
    </label>
  );
}
