import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { unwrap } from '../api/client';
import { useSubmit } from '../api/hooks';
import { t } from '../i18n';
import type { SearchModel } from '../search/search';
import { Field, TextArea } from '../ui/Field';
import { useMainButton } from './buttons';
import { TG_ROOT, useTelegram } from './context';
import { ModelPrices, ModelSearch } from './ModelSearch';
import { tgApi } from './tgApi';

interface Form {
  model: SearchModel | null;
  serviceIds: string[];
  name: string;
  phone: string;
  comment: string;
  consent: boolean;
}

const EMPTY: Form = { model: null, serviceIds: [], name: '', phone: '', comment: '', consent: false };

/** The confirmed phone fills the field; the customer may still change it. */
function useLinkedPhone(onPhone: (phone: string) => void) {
  useEffect(() => {
    let active = true;
    void unwrap(tgApi.GET('/api/v1/tg/me'))
      .then((me) => {
        if (active && me.phone) onPhone(me.phone);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [onPhone]);
}

function Fields({
  form,
  set,
  errors,
}: {
  form: Form;
  set: (next: Partial<Form>) => void;
  errors: Record<string, string>;
}) {
  return (
    <>
      <Field
        label={t('tg.new.name')}
        value={form.name}
        autoComplete="name"
        onChange={(e) => set({ name: e.target.value })}
        error={errors.name}
      />
      <Field
        label={t('tg.new.phone')}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        value={form.phone}
        onChange={(e) => set({ phone: e.target.value })}
        error={errors.phone}
        required
      />
      <TextArea
        label={t('tg.new.comment')}
        value={form.comment}
        onChange={(e) => set({ comment: e.target.value })}
        error={errors.comment}
        rows={3}
      />
      <label className="tg-consent">
        <input type="checkbox" checked={form.consent} onChange={(e) => set({ consent: e.target.checked })} />
        <span>{t('tg.new.consent')}</span>
      </label>
      {errors.consent && <span className="field__error">{errors.consent}</span>}
    </>
  );
}

/** Request for a repair from Telegram: lands in the admin marked "Telegram". */
export function NewRequestScreen() {
  const app = useTelegram();
  const submit = useSubmit();
  const [form, setForm] = useState<Form>(EMPTY);
  const [accepted, setAccepted] = useState<string>();
  const set = (next: Partial<Form>) => setForm((f) => ({ ...f, ...next }));
  const [onPhone] = useState(() => (phone: string) => setForm((f) => (f.phone ? f : { ...f, phone })));
  useLinkedPhone(onPhone);

  async function send() {
    const body = {
      name: form.name.trim() || null,
      phone: form.phone,
      modelSlug: form.model?.slug ?? null,
      serviceIds: form.model ? form.serviceIds : [],
      comment: form.comment.trim() || null,
      consent: form.consent,
    };
    const done = await submit.run(() => unwrap(tgApi.POST('/api/v1/tg/requests', { body })));
    if (done) setAccepted(done.message);
  }

  const ready = !accepted && form.phone.trim() !== '' && form.consent;
  useMainButton(
    app,
    accepted
      ? null
      : { text: t('tg.new.send'), onClick: () => void send(), disabled: !ready, busy: submit.busy },
  );

  if (accepted) {
    return (
      <section className="tg-screen">
        <h1 className="disp tg-title">{t('tg.new.doneTitle')}</h1>
        <p>{accepted}</p>
        <Link className="btn btn--ghost cut" to={TG_ROOT}>
          {t('tg.orders.title')}
        </Link>
      </section>
    );
  }
  return (
    <section className="tg-screen tg-form">
      <h1 className="disp tg-title">{t('tg.new.title')}</h1>
      {form.model ? (
        <p className="tg-model">
          <b>{form.model.name}</b>{' '}
          <button type="button" className="tg-link" onClick={() => set({ model: null, serviceIds: [] })}>
            {t('tg.new.otherModel')}
          </button>
        </p>
      ) : (
        <ModelSearch onPick={(model) => set({ model, serviceIds: [] })} />
      )}
      {form.model && (
        <ModelPrices
          slug={form.model.slug}
          value={form.serviceIds}
          onChange={(ids) => set({ serviceIds: ids })}
        />
      )}
      <Fields form={form} set={set} errors={submit.fieldErrors} />
    </section>
  );
}
