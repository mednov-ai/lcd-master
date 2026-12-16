import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { api, unwrap } from '../../api/client';
import { useQuery, useSubmit } from '../../api/hooks';
import { t } from '../../i18n';
import { formatPrice } from '../../track/format';
import { Button } from '../../ui/Button';
import { Field, TextArea } from '../../ui/Field';
import { CustomerBlock } from './CustomerBlock';
import { ModelPicker, type Device } from './ModelPicker';
import {
  loadCatalog,
  loadPoints,
  orderPath,
  type CatalogView,
  type PointView,
  type RequestView,
} from './model';
import { ServicePicker, type ModelService } from './ServicePicker';

/** Due date from the date field: the end of that working day in local time. */
const DUE_HOUR = 'T20:00';

interface Form {
  phone: string;
  name: string;
  device: Device;
  serviceIds: string[];
  imei: string;
  appearance: string;
  kit: string;
  problem: string;
  pointId: string;
  due: string;
  comment: string;
}

const EMPTY: Form = {
  phone: '',
  name: '',
  device: { model: null, text: '' },
  serviceIds: [],
  imei: '',
  appearance: '',
  kit: '',
  problem: '',
  pointId: '',
  due: '',
  comment: '',
};

/** A site request fills the form: phone, name, model, the works with promised prices and the visit point. */
export function fromRequest(
  request: RequestView | undefined,
  catalog: CatalogView | undefined,
): Partial<Form> {
  if (!request) return {};
  const model = catalog?.models.find((m) => m.id === request.modelId) ?? null;
  const services: string[] = [];
  for (const item of request.items) if (item.serviceId) services.push(item.serviceId);
  return {
    phone: request.phone,
    name: request.name ?? '',
    device: { model, text: model?.name ?? request.modelName ?? '' },
    serviceIds: model ? services : [],
    problem: request.comment ?? '',
    pointId: request.visitPointId ?? '',
  };
}

function body(form: Form, pointId: string, requestId: string | undefined) {
  const optional = (value: string) => (value.trim() ? value : null);
  return {
    phone: form.phone,
    name: optional(form.name),
    pointId,
    modelId: form.device.model?.id ?? null,
    deviceName: form.device.model ? null : form.device.text,
    serviceIds: form.device.model ? form.serviceIds : [],
    problem: form.problem,
    imei: optional(form.imei),
    appearance: optional(form.appearance),
    kit: optional(form.kit),
    comment: optional(form.comment),
    dueAt: form.due ? new Date(form.due + DUE_HOUR).toISOString() : null,
    requestId: requestId ?? null,
  };
}

type Setter = <K extends keyof Form>(key: K) => (value: Form[K]) => void;

interface FieldsProps {
  form: Form;
  set: Setter;
  errors: Record<string, string>;
}

/** What the device is like and what is wrong with it: the seller writes it while the customer is there. */
function ConditionFields({ form, set, errors }: FieldsProps) {
  return (
    <>
      <TextArea
        label={t('admin.order.problem')}
        value={form.problem}
        onChange={(e) => set('problem')(e.target.value)}
        error={errors.problem}
        required
        rows={3}
      />
      <div className="adm-grid2">
        <Field
          label={t('admin.order.imei')}
          inputMode="numeric"
          value={form.imei}
          onChange={(e) => set('imei')(e.target.value)}
          error={errors.imei}
        />
        <Field
          label={t('admin.order.kit')}
          hint={t('admin.order.kitHint')}
          value={form.kit}
          onChange={(e) => set('kit')(e.target.value)}
          error={errors.kit}
        />
      </div>
      <TextArea
        label={t('admin.order.appearance')}
        hint={t('admin.order.appearanceHint')}
        value={form.appearance}
        onChange={(e) => set('appearance')(e.target.value)}
        error={errors.appearance}
        rows={2}
      />
    </>
  );
}

/** Where the device stays, by when, and a note for the master. */
function PlaceFields({
  form,
  set,
  errors,
  pointId,
  points,
}: FieldsProps & { pointId: string; points: PointView[] }) {
  return (
    <>
      <div className="adm-grid2">
        <label className="field">
          <span className="field__label">{t('admin.order.point')}</span>
          <select className="adm-select cut" value={pointId} onChange={(e) => set('pointId')(e.target.value)}>
            {points.map((point) => (
              <option key={point.id} value={point.id}>
                {point.name}
              </option>
            ))}
          </select>
        </label>
        <Field
          label={t('admin.order.due')}
          type="date"
          value={form.due}
          onChange={(e) => set('due')(e.target.value)}
          error={errors.dueAt}
        />
      </div>
      <TextArea
        label={t('admin.order.comment')}
        value={form.comment}
        onChange={(e) => set('comment')(e.target.value)}
        error={errors.comment}
        rows={2}
      />
    </>
  );
}

/** "Works: 2 · from 4 500 ₽" beside the submit button, which stays at the bottom of a phone screen. */
function Picked({ ids, prices }: { ids: string[]; prices: ModelService[] }) {
  if (ids.length === 0) return <span />;
  let sum = 0;
  let from = false;
  for (const service of prices) {
    if (!ids.includes(service.serviceId)) continue;
    sum += service.priceRub ?? 0;
    if (service.fromPrice || service.priceRub == null) from = true;
  }
  return <span>{t('admin.order.picked', { count: ids.length, sum: formatPrice(sum, from) })}</span>;
}

function OrderForm({ catalog, request }: { catalog: CatalogView | undefined; request?: RequestView }) {
  const navigate = useNavigate();
  const submit = useSubmit();
  const points = useQuery(loadPoints);
  const [form, setForm] = useState<Form>(() => ({ ...EMPTY, ...fromRequest(request, catalog) }));
  const set: Setter = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const pointId = form.pointId || points.data?.[0]?.id || '';
  const errors = submit.fieldErrors;
  const [prices, setPrices] = useState<ModelService[]>([]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const call = api.POST('/api/v1/admin/orders', { body: body(form, pointId, request?.id) });
    const order = await submit.run(() => unwrap(call));
    if (order) void navigate(orderPath(order.id));
  }

  const slug = form.device.model?.slug;
  return (
    <form className="adm-form adm-form--wide" onSubmit={onSubmit}>
      <CustomerBlock
        phone={form.phone}
        name={form.name}
        onPhone={set('phone')}
        onName={set('name')}
        errors={errors}
      />
      <ModelPicker
        catalog={catalog}
        value={form.device}
        onChange={set('device')}
        error={errors.deviceName ?? errors.modelId}
      />
      {slug && (
        <ServicePicker
          slug={slug}
          value={form.serviceIds}
          onChange={set('serviceIds')}
          error={errors.serviceIds}
          onPrices={setPrices}
        />
      )}
      <ConditionFields form={form} set={set} errors={errors} />
      <PlaceFields form={form} set={set} errors={errors} pointId={pointId} points={points.data ?? []} />
      <div className="adm-intake__foot">
        <Picked ids={slug ? form.serviceIds : []} prices={prices} />
        <Button type="submit" busy={submit.busy} disabled={!pointId}>
          {t('admin.order.create')}
        </Button>
      </div>
    </form>
  );
}

/** Taking a device at the counter; opened from a request it starts filled with that request. */
export function NewOrderPage() {
  const location = useLocation();
  const request = (location.state as { request?: RequestView } | null)?.request;
  const catalog = useQuery(loadCatalog);
  const ready = catalog.data !== undefined || catalog.error !== undefined;
  return (
    <section className="adm-page">
      <h1 className="disp adm-title">{request ? t('admin.order.fromRequest') : t('admin.order.newTitle')}</h1>
      {ready && <OrderForm catalog={catalog.data} request={request} />}
    </section>
  );
}
