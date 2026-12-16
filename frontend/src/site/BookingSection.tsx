import { useState, type FormEvent } from 'react';
import { api, unwrap } from '../api/client';
import { useSubmit } from '../api/hooks';
import { t } from '../i18n';
import { formatPhone } from '../track/format';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { fullPhone, isNationalComplete } from '../ui/phone';
import { PhoneField } from '../ui/PhoneField';
import type { Channel } from '../contact/links';
import { ChannelChoice } from './ChannelChoice';
import { ANCHORS, PHONES, PRIVACY_PATH, REPAIR_POINT } from './contacts';
import { pointText, RepairPoint } from './RepairPoint';
import type { PublicPrice } from './prices';
import { revealRef } from './reveal';

/** What the visitor chose above: the request is filled with it. */
export interface Choice {
  slug: string;
  name: string;
  services: PublicPrice[];
}

interface FormState {
  name: string;
  /** The 10 digits after +7. */
  phone: string;
  /** How the visitor wants to be contacted; nothing chosen is null. */
  channel: Channel | null;
  comment: string;
  consent: boolean;
  /** Hidden field: people never fill it, bots do. */
  website: string;
}

const EMPTY: FormState = { name: '', phone: '', channel: null, comment: '', consent: false, website: '' };

function localErrors(form: FormState): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!isNationalComplete(form.phone)) errors.phone = t('site.form.phoneBad');
  if (!form.consent) errors.consent = t('site.form.consentRequired');
  return errors;
}

function Done({ onAgain }: { onAgain: () => void }) {
  return (
    <div className="book__done" role="status">
      <h2 className="book__title">{t('site.form.doneTitle')}</h2>
      <p>{t('site.form.doneText')}</p>
      <Button variant="dark" onClick={onAgain}>
        {t('site.form.another')}
      </Button>
    </div>
  );
}

/** Consent to personal data processing, with a link to the policy in a new tab: the form keeps what was typed. */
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
          {t('site.form.consent')}{' '}
          <a href={`${import.meta.env.BASE_URL}${PRIVACY_PATH}`} target="_blank" rel="noopener">
            {t('site.form.consentLink')}
          </a>
          . {t('site.form.consentAction')}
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
      phone: fullPhone(form.phone),
      modelSlug: choice?.slug ?? null,
      serviceIds: choice ? choice.services.map((s) => s.serviceId) : [],
      comment: form.comment.trim() || null,
      consent: form.consent,
      contactChannel: form.channel,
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
      <h2 className="book__title">{t('site.form.title')}</h2>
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
      <PhoneField
        label={t('site.form.phone')}
        value={form.phone}
        error={errors.phone}
        onChange={(phone) => set({ phone })}
      />
      <ChannelChoice value={form.channel} onChange={(channel) => set({ channel })} />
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

/** One large segment of the emblem ring, a thin outline: the only decoration of the burgundy block. */
function RingSegment() {
  return (
    <svg className="end__arc" viewBox="0 0 264 160" aria-hidden="true">
      <path
        d="M50 -25 C74 -46 101 -56 132 -56 S190 -46 214 -25 H170 Q132 -38 94 -25 Z"
        transform="translate(0 70)"
      />
    </svg>
  );
}

/**
 * The burgundy ending: where to bring the device, phones and route, and the request form, which keeps
 * the model and services chosen above.
 */
export function BookingSection({ choice }: { choice: Choice | undefined }) {
  return (
    <section className="end" id={ANCHORS.contacts} ref={revealRef}>
      <RingSegment />
      <div className="wrap end__grid">
        <div className="end__info">
          <p className="eyebrow eyebrow--light">{t('site.end.eyebrow')}</p>
          <h2 className="end__title">
            {t('site.end.titleA')}
            <br />
            {t('site.end.titleB')}
          </h2>
          <p className="end__address">{pointText(REPAIR_POINT.org, 'address')}</p>
          <p className="end__offer">{pointText(REPAIR_POINT.org, 'offer')}</p>
          <span className="stub stub--light">{t('site.contacts.hoursStub')}</span>
          <div className="end__phones">
            {PHONES.map((phone) => (
              <a key={phone} href={`tel:${phone}`}>
                {formatPhone(phone)}
              </a>
            ))}
          </div>
          <p className="end__pay">{t('site.contacts.pay')}</p>
          <a className="link link--light" href={REPAIR_POINT.route} target="_blank" rel="noopener noreferrer">
            {t('site.end.route')}
          </a>
        </div>
        <div className="book cut" id={ANCHORS.book}>
          <BookingForm choice={choice} />
        </div>
      </div>
    </section>
  );
}
