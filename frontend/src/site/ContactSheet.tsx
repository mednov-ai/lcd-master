import { useEffect, useRef, type KeyboardEvent, type MouseEvent, type RefObject } from 'react';
import { t } from '../i18n';
import { formatPhone } from '../track/format';
import { ANCHORS, MAIN_PHONE } from './contacts';
import { masterLink } from './masterMessage';
import './contact.css';

interface ContactSheetProps {
  open: boolean;
  model: string;
  /** Ready text for the messengers: the model and the ticked services. */
  text: string;
  onClose: () => void;
  /**
   * Gets the focus back once the dialog has closed. Not before: while the dialog is modal the page under it
   * is inert, and Safari does not focus a button on a click, so close() alone would leave the focus on the body.
   */
  returnFocus: RefObject<HTMLElement | null>;
}

const ICONS = {
  book: 'M5 4h14v16H5zM9 9h6M9 13h6M9 17h3',
  chat: 'M4 5h16v11H9l-5 4z',
  plane: 'M3 11 21 4l-4 16-6-6-4 3 1-5 8-6-10 5z',
  call: 'M6 3h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 4 5a2 2 0 0 1 2-2z',
} as const;

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg className="sheet__icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

interface RowProps {
  icon: keyof typeof ICONS;
  title: string;
  hint: string;
  href: string;
  external?: boolean;
  /** The request row leads down to the form; the others go out of the site. */
  arrow?: string;
  onClick?: () => void;
}

/** One way to get in touch: a link, so the browser itself opens the chat or the call on the press. */
function Row({ icon, title, hint, href, external, arrow = '↗', onClick }: RowProps) {
  return (
    <a
      className="sheet__row cut"
      href={href}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
      onClick={onClick}
    >
      <Icon name={icon} />
      <span className="sheet__text">
        <b>{title}</b>
        <small>{hint}</small>
      </span>
      <span className="sheet__go" aria-hidden="true">
        {arrow}
      </span>
    </a>
  );
}

/** The text also goes to the clipboard: it can be pasted if the messenger did not fill it in. */
function copy(text: string) {
  navigator.clipboard?.writeText(text).catch(() => undefined);
}

/** After "Leave a request" the page goes to the form; the name field gets the focus. */
function focusForm() {
  requestAnimationFrame(() => {
    const field = document.querySelector<HTMLInputElement>(
      `#${ANCHORS.book} input[autocomplete="given-name"]`,
    );
    field?.focus({ preventScroll: true });
  });
}

/** Opens the dialog as modal and closes it, then gives the focus back (see returnFocus). */
function useModal(open: boolean, returnFocus: RefObject<HTMLElement | null>) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) {
      dialog.close();
      returnFocus.current?.focus({ preventScroll: true });
    }
  }, [open, returnFocus]);
  return ref;
}

/**
 * "How is it easier for you?" (specs/site-contact): a request, WhatsApp, Telegram or a call to the main phone.
 * A modal dialog: the browser keeps the focus inside; Esc closes only the dialog, the chosen model stays.
 */
export function ContactSheet({ open, model, text, onClose, returnFocus }: ContactSheetProps) {
  const ref = useModal(open, returnFocus);

  const onKeyDown = (e: KeyboardEvent<HTMLDialogElement>) => {
    if (e.key !== 'Escape') return;
    // The page's own Esc would drop the model: the dialog takes the press.
    e.preventDefault();
    onClose();
  };
  const onBackdrop = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === ref.current) onClose();
  };
  const phone = formatPhone(MAIN_PHONE);
  const book = () => {
    onClose();
    focusForm();
  };
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby="contact-sheet-title"
      onKeyDown={onKeyDown}
      onClick={onBackdrop}
    >
      <div className="sheet__body">
        <button
          type="button"
          className="sheet__close"
          aria-label={t('site.contactMaster.close')}
          onClick={onClose}
        >
          ×
        </button>
        <h2 className="sheet__title" id="contact-sheet-title">
          {t('site.contactMaster.sheetTitle')}
        </h2>
        <p className="sheet__lead">{t('site.contactMaster.sheetLead', { model })}</p>
        <div className="sheet__rows">
          <Row
            icon="book"
            title={t('site.contactMaster.book')}
            hint={t('site.contactMaster.bookHint')}
            href={`#${ANCHORS.book}`}
            arrow="↓"
            onClick={book}
          />
          <Row
            icon="chat"
            title={t('site.contactMaster.whatsapp')}
            hint={phone}
            href={masterLink('WHATSAPP', text)}
            external
            onClick={() => copy(text)}
          />
          <Row
            icon="plane"
            title={t('site.contactMaster.telegram')}
            hint={phone}
            href={masterLink('TELEGRAM', text)}
            external
            onClick={() => copy(text)}
          />
          <Row
            icon="call"
            title={t('site.contactMaster.call')}
            hint={phone}
            href={masterLink('PHONE', text)}
          />
        </div>
      </div>
    </dialog>
  );
}
