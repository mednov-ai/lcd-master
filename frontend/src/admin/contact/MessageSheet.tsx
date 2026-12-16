import { useState } from 'react';
import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import { TextArea } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import { contactLink, type Channel } from '../../contact/links';

export interface TemplateChoice {
  value: string;
  label: string;
}

interface Props {
  channel: Channel;
  phone: string;
  initial: string;
  /** Other templates to start from (an order offers three); empty for a request. */
  choices?: TemplateChoice[];
  choice?: string;
  onChoice?: (value: string) => void;
  onClose: () => void;
}

/**
 * The ready text before WhatsApp or Telegram opens. "Open" is a real link: Safari on an iPhone follows it and
 * lets the clipboard be written only right in the tap, without anything awaited before (design.md, decision 6).
 */
export function MessageSheet({ channel, phone, initial, choices = [], choice, onChoice, onClose }: Props) {
  const { showError, showMessage } = useToast();
  const [text, setText] = useState(initial);
  const [seen, setSeen] = useState(initial);
  // Another template chosen: its text replaces what was there.
  if (initial !== seen) {
    setSeen(initial);
    setText(initial);
  }
  const name = t(`admin.contact.channels.${channel}`);

  function copy(confirm: boolean) {
    const clipboard = navigator.clipboard as Clipboard | undefined;
    if (!clipboard) {
      showError(t('admin.contact.copyFailed'));
      return;
    }
    clipboard.writeText(text).then(
      () => {
        if (confirm) showMessage(t('admin.contact.copied'));
      },
      () => showError(t('admin.contact.copyFailed')),
    );
  }

  return (
    <div className="adm-sheet cut" role="group" aria-label={t('admin.contact.title')}>
      {choices.length > 1 && (
        <label className="field">
          <span className="field__label">{t('admin.contact.template')}</span>
          <select className="adm-select cut" value={choice} onChange={(e) => onChoice?.(e.target.value)}>
            {choices.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      )}
      <TextArea
        label={t('admin.contact.text')}
        value={text}
        rows={5}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="adm-actions">
        <a
          className="btn cut"
          href={contactLink(channel, phone, text)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => copy(false)}
        >
          {t('admin.contact.open', { channel: name })}
        </a>
        <Button variant="ghost" onClick={() => copy(true)}>
          {t('admin.contact.copyOnly')}
        </Button>
        <Button variant="ghost" onClick={onClose}>
          {t('admin.contact.close')}
        </Button>
      </div>
    </div>
  );
}
