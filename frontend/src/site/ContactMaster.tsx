import { useRef, useState } from 'react';
import { t } from '../i18n';
import { ContactSheet } from './ContactSheet';
import { masterMessage, pickedNames } from './masterMessage';
import type { PublicPrice } from './prices';

interface ContactMasterProps {
  model: string;
  services: PublicPrice[];
  picked: string[];
}

/**
 * "Don't know what broke?" in the prices panel (specs/site-contact): the dialog opens only on the press,
 * never by itself.
 */
export function ContactMaster({ model, services, picked }: ContactMasterProps) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    button.current?.focus({ preventScroll: true });
  };
  const text = masterMessage(model, pickedNames(services, picked));
  return (
    <div className="ask-master cut">
      <p className="ask-master__title">{t('site.contactMaster.title')}</p>
      <p className="ask-master__lead">{t('site.contactMaster.lead')}</p>
      <button ref={button} type="button" className="btn cut ask-master__open" onClick={() => setOpen(true)}>
        {t('site.contactMaster.open')}
        <span aria-hidden="true">↗</span>
      </button>
      <ContactSheet open={open} model={model} text={text} onClose={close} />
    </div>
  );
}
