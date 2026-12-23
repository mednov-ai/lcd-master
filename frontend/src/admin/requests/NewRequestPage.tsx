import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { api, unwrap } from '../../api/client';
import { useQuery, useSubmit } from '../../api/hooks';
import type { components } from '../../api/schema';
import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import { TextArea } from '../../ui/Field';
import { fullPhone, nationalOf } from '../../ui/phone';
import { PhoneField } from '../../ui/PhoneField';
import { useToast } from '../../ui/Toast';
import { ChannelPicker } from '../contact/ChannelPicker';
import type { Channel } from '../../contact/links';
import { NameField } from '../names/NameField';
import { ModelPicker, type Device } from '../orders/ModelPicker';
import { loadCatalog } from '../orders/model';

type ManualSource = NonNullable<components['schemas']['ManualRequestForm']['source']>;

const SOURCES: ManualSource[] = ['CALL', 'MESSAGE', 'WALK_IN'];

interface Form {
  source: ManualSource;
  phone: string;
  name: string;
  device: Device;
  channel: Channel | null;
  comment: string;
}

const EMPTY: Form = {
  source: 'CALL',
  phone: '',
  name: '',
  device: { model: null, text: '' },
  channel: null,
  comment: '',
};

function body(form: Form) {
  const optional = (value: string) => (value.trim() ? value.trim() : null);
  return {
    source: form.source,
    phone: form.phone,
    name: optional(form.name),
    modelId: form.device.model?.id ?? null,
    modelName: form.device.model ? null : optional(form.device.text),
    contactChannel: form.channel,
    comment: optional(form.comment),
  };
}

/** A customer who called, wrote or came in: the request is in work at once and led by its author (specs/repair-requests). */
export function NewRequestPage() {
  const navigate = useNavigate();
  const submit = useSubmit();
  const { showMessage } = useToast();
  const catalog = useQuery(loadCatalog);
  const [form, setForm] = useState<Form>(EMPTY);
  const set =
    <K extends keyof Form>(key: K) =>
    (value: Form[K]) =>
      setForm((f) => ({ ...f, [key]: value }));
  const errors = submit.fieldErrors;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const saved = await submit.run(() => unwrap(api.POST('/api/v1/admin/requests', { body: body(form) })));
    if (!saved) return;
    showMessage(t('admin.requests.created'));
    void navigate('/admin/requests?status=IN_PROGRESS');
  }

  return (
    <section className="adm-page">
      <h1 className="disp adm-title">{t('admin.requests.newTitle')}</h1>
      <form className="adm-form adm-form--wide" onSubmit={onSubmit}>
        <div className="adm-grid2">
          <label className="field">
            <span className="field__label">{t('admin.requests.from')}</span>
            <select
              className="adm-select cut"
              value={form.source}
              onChange={(e) => set('source')(e.target.value as ManualSource)}
            >
              {SOURCES.map((source) => (
                <option key={source} value={source}>
                  {t(`admin.requests.source.${source}`)}
                </option>
              ))}
            </select>
          </label>
          <ChannelPicker value={form.channel} onChange={set('channel')} />
        </div>
        <div className="adm-grid2">
          <PhoneField
            label={t('admin.order.phone')}
            autoComplete="off"
            value={nationalOf(form.phone)}
            onChange={(digits) => set('phone')(digits === '' ? '' : fullPhone(digits))}
            error={errors.phone}
            required
          />
          <NameField
            label={t('admin.order.name')}
            value={form.name}
            onChange={set('name')}
            error={errors.name}
          />
        </div>
        <ModelPicker
          catalog={catalog.data}
          value={form.device}
          onChange={set('device')}
          error={errors.modelName ?? errors.modelId}
        />
        <TextArea
          label={t('admin.requests.problem')}
          value={form.comment}
          onChange={(e) => set('comment')(e.target.value)}
          error={errors.comment}
          rows={3}
        />
        <div className="adm-row">
          <Button type="submit" busy={submit.busy}>
            {t('admin.requests.create')}
          </Button>
        </div>
      </form>
    </section>
  );
}
