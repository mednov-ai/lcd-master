import { useState, type FormEvent } from 'react';
import { api, unwrap } from '../api/client';
import { useSubmit } from '../api/hooks';
import { t } from '../i18n';
import { formatPhone } from '../track/format';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { ANCHORS, PHONES } from './contacts';
import { RepairPoint } from './RepairPoint';
import type { PublicPrice } from './prices';

/** What the visitor chose above: the request is filled with it. */
export interface Choice {
  slug: string;
  name: string;
  services: PublicPrice[];
}

const RUSSIAN_DIGITS = 10;
const WITH_COUNTRY = 11;

/** All digits of a Russian number are there: 10 digits, or 11 starting with 7 or 8. */
export function isPhoneComplete(text: string): boolean {
  const digits = text.replace(/\D/g, '');
  if (digits.length === RUSSIAN_DIGITS) return true;
  return digits.length === WITH_COUNTRY && (digits.startsWith('7') || digits.startsWith('8'));
}

interface FormState {
  name: string;
  phone: string;
  comment: string;
  consent: boolean;
  /** Hidden field: people never fill it, bots do. */
  website: string;
}

const EMPTY: FormState = { name: '', phone: '', comment: '', consent: false, website: '' };

function localErrors(form: FormState): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!isPhoneComplete(form.phone)) errors.phone = t('site.form.phoneBad');
  if (!form.consent) errors.consent = t('site.form.consentRequired');
  return errors;
}

function Done({ onAgain }: { onAgain: () => void }) {
  return (
    <div className="book__done" role="status">
      <h2 className="disp">{t('site.form.doneTitle')}</h2>
      <p>{t('site.form.doneText')}</p>
      <Button variant="dark" onClick={onAgain}>
        {t('site.form.another')}
      </Button>
    </div>
  );
}

/** Consent to personal data processing; the text itself is a placeholder until the customer gives it. */
function Consent({
  checked,
  error,
  onChange,
}: {
  checked: boolean;
  error?: string;
  onChange: (on: boolean) => void;
}) {
  return (
    <>
      <label className={error ? 'book__consent book__consent--error' : 'book__consent'}>
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span>
          {t('site.form.consent')} <span className="stub">{t('site.form.consentStub')}</span>
        </span>
      </label>
      {error && (
        <span className="book__error" role="alert">
          {error}
        </span>
      )}
    </>
  );
}

function BookingForm({ choice }: { choice: Choice | undefined }) {
  const submit = useSubmit();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [checked, setChecked] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  const errors = { ...submit.fieldErrors, ...checked };
  const set = (patch: Partial<FormState>) => setForm({ ...form, ...patch });

  async function send(e: FormEvent) {
    e.preventDefault();
    const found = localErrors(form);
    setChecked(found);
    if (Object.keys(found).length > 0) return;
    const body = {
      name: form.name.trim() || null,
      phone: form.phone,
      modelSlug: choice?.slug ?? null,
      serviceIds: choice ? choice.services.map((s) => s.serviceId) : [],
      comment: form.comment.trim() || null,
      consent: form.consent,
      website: form.website || null,
    };
    const created = await submit.run(() => unwrap(api.POST('/api/v1/requests', { body })));
    if (created !== undefined) {
      setForm(EMPTY);
      setDone(true);
    }
  }

  if (done) return <Done onAgain={() => setDone(false)} />;
  const services = choice?.services.map((s) => s.name).join(', ');
  return (
    <form className="book__form" noValidate onSubmit={send}>
      <h2 className="disp">{t('site.form.title')}</h2>
      <p>{t('site.form.lead')}</p>
      <RepairPoint />
      {choice && (
        <p className="book__picked">
          {t('site.form.picked')}: <b>{choice.name}</b>
          {services && ` — ${services}`}
        </p>
      )}
      <Field
        label={t('site.form.name')}
        autoComplete="given-name"
        value={form.name}
        error={errors.name}
        onChange={(e) => set({ name: e.target.value })}
      />
      <Field
        label={t('site.form.phone')}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        value={form.phone}
        error={errors.phone}
        onChange={(e) => set({ phone: e.target.value })}
      />
      <Field
        label={choice ? t('site.form.comment') : t('site.form.device')}
        value={form.comment}
        error={errors.comment}
        onChange={(e) => set({ comment: e.target.value })}
      />
      <input
        className="book__trap"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        name="website"
        value={form.website}
        onChange={(e) => set({ website: e.target.value })}
      />
      <Consent checked={form.consent} error={errors.consent} onChange={(consent) => set({ consent })} />
      <Button type="submit" variant="dark" busy={submit.busy} shimmer>
        {t('site.form.send')}
      </Button>
    </form>
  );
}

/** Phones and the request form: the request keeps the model and services chosen above. */
export function BookingSection({ choice }: { choice: Choice | undefined }) {
  return (
    <section className="contact" id={ANCHORS.contacts}>
      <div>
        <h2 className="big">{t('site.contacts.title')}</h2>
        <div className="phones">
          {PHONES.map((phone) => (
            <a key={phone} href={`tel:${phone}`}>
              {formatPhone(phone)}
            </a>
          ))}
        </div>
        <p className="small">{t('site.contacts.pay')}</p>
        <span className="stub">{t('site.contacts.hoursStub')}</span>
      </div>
      <div className="book cut" id={ANCHORS.book}>
        <BookingForm choice={choice} />
      </div>
    </section>
  );
}
