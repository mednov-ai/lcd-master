import { useCallback, useState, type FormEvent } from 'react';
import { api, unwrap } from '../../api/client';
import { useQuery } from '../../api/hooks';
import type { components } from '../../api/schema';
import { t } from '../../i18n';
import { formatPrice, formatRub } from '../../track/format';
import { Button } from '../../ui/Button';
import { Field, TextArea } from '../../ui/Field';
import { hasRole, useStaff } from '../auth/auth';
import { StaleNote, useOrderAction, type OrderAction, type PanelProps } from './actions';
import { baseline, isClosed, loadCatalog } from './model';

type Item = components['schemas']['OrderItemView'];

function price(text: string): number | null {
  return text === '' ? null : Number(text);
}

function Diagnosis({ order, onSaved, onRefresh }: PanelProps) {
  const action = useOrderAction(onSaved);
  const [text, setText] = useState(order.diagnosis ?? '');

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const body = { diagnosis: text, version: order.version };
    const path = { params: { path: { id: order.id } } };
    void action.act(() => unwrap(api.PUT('/api/v1/admin/orders/{id}/diagnosis', { ...path, body })));
  }

  return (
    <form className="adm-form" onSubmit={onSubmit}>
      <TextArea
        label={t('admin.order.diagnosis')}
        value={text}
        onChange={(e) => setText(e.target.value)}
        error={action.fieldErrors.diagnosis}
        rows={3}
      />
      <div>
        <Button type="submit" variant="dark" busy={action.busy} disabled={text === (order.diagnosis ?? '')}>
          {t('admin.order.save')}
        </Button>
      </div>
      <StaleNote action={action} onRefresh={onRefresh} />
    </form>
  );
}

function ItemRow({ order, item, action }: { order: PanelProps['order']; item: Item; action: OrderAction }) {
  const [value, setValue] = useState(item.priceRub == null ? '' : String(item.priceRub));
  const [from, setFrom] = useState(item.fromPrice);
  const path = { params: { path: { id: order.id, itemId: item.id } } };
  const changed = price(value) !== (item.priceRub ?? null) || from !== item.fromPrice;

  function save() {
    const body = { priceRub: price(value), fromPrice: from, version: order.version };
    void action.act(() => unwrap(api.PUT('/api/v1/admin/orders/{id}/items/{itemId}', { ...path, body })));
  }

  function remove() {
    const params = { path: path.params.path, query: { version: order.version } };
    void action.act(() => unwrap(api.DELETE('/api/v1/admin/orders/{id}/items/{itemId}', { params })));
  }

  const closed = isClosed(order.status);
  return (
    <li className="adm-list__row adm-item">
      <span className="adm-list__main">{item.serviceName}</span>
      <label className="adm-check" title={t('admin.prices.fromLabel')}>
        <input
          type="checkbox"
          aria-label={`${item.serviceName}: ${t('admin.prices.fromLabel')}`}
          checked={from}
          disabled={closed}
          onChange={(e) => setFrom(e.target.checked)}
        />
        {t('admin.prices.from')}
      </label>
      <input
        className="adm-price cut"
        type="number"
        min={0}
        inputMode="numeric"
        aria-label={t('admin.order.itemPrice', { name: item.serviceName })}
        placeholder={t('admin.order.priceOnCheck')}
        value={value}
        disabled={closed}
        onChange={(e) => setValue(e.target.value)}
      />
      {!closed && changed && (
        <Button variant="dark" busy={action.busy} onClick={save}>
          {t('admin.order.save')}
        </Button>
      )}
      {!closed && (
        <Button
          variant="ghost"
          busy={action.busy}
          onClick={remove}
          aria-label={t('admin.order.removeItem', { name: item.serviceName })}
        >
          {t('admin.order.remove')}
        </Button>
      )}
      {item.catalogPriceRub != null && item.catalogPriceRub !== item.priceRub && (
        <span className="adm-list__sub">
          {t('admin.order.catalogPrice', { price: formatRub(item.catalogPriceRub) })}
        </span>
      )}
    </li>
  );
}

/** A catalog work of the order's model, or any work typed by hand with its price. */
function AddItem({ order, action }: { order: PanelProps['order']; action: OrderAction }) {
  const catalog = useQuery(loadCatalog);
  const slug = catalog.data?.models.find((m) => m.id === order.modelId)?.slug;
  const loadPrices = useCallback(
    (signal: AbortSignal) =>
      slug
        ? unwrap(api.GET('/api/v1/models/{slug}/prices', { params: { path: { slug } }, signal }))
        : Promise.resolve(undefined),
    [slug],
  );
  const prices = useQuery(loadPrices);
  const [serviceId, setServiceId] = useState('');
  const [name, setName] = useState('');
  const [sum, setSum] = useState('');
  const taken = new Set(order.items.map((item) => item.serviceId));
  const offered = (prices.data?.services ?? []).filter((s) => !taken.has(s.serviceId));

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const body = serviceId
      ? { serviceId, version: order.version }
      : { name, priceRub: price(sum), version: order.version };
    const path = { params: { path: { id: order.id } } };
    const done = await action.act(() =>
      unwrap(api.POST('/api/v1/admin/orders/{id}/items', { ...path, body })),
    );
    if (!done) return;
    setServiceId('');
    setName('');
    setSum('');
  }

  return (
    <form className="adm-form adm-add" onSubmit={onSubmit}>
      <h3 className="adm-h3">{t('admin.order.addItem')}</h3>
      {offered.length > 0 && (
        <select
          className="adm-select cut"
          aria-label={t('admin.order.fromCatalogWork')}
          value={serviceId}
          onChange={(e) => setServiceId(e.target.value)}
        >
          <option value="">{t('admin.order.byHand')}</option>
          {offered.map((s) => (
            <option key={s.serviceId} value={s.serviceId}>
              {s.name} — {s.priceRub == null ? t('admin.order.priceOnCheck') : formatPrice(s.priceRub, s.fromPrice)}
            </option>
          ))}
        </select>
      )}
      {!serviceId && (
        <div className="adm-grid2">
          <Field
            label={t('admin.order.workName')}
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={action.fieldErrors.name}
          />
          <Field
            label={t('admin.order.workPrice')}
            type="number"
            min={0}
            inputMode="numeric"
            value={sum}
            onChange={(e) => setSum(e.target.value)}
            error={action.fieldErrors.priceRub}
          />
        </div>
      )}
      <div>
        <Button type="submit" variant="dark" busy={action.busy} disabled={!serviceId && !name.trim()}>
          {t('admin.order.add')}
        </Button>
      </div>
    </form>
  );
}

function Totals({ order, action }: { order: PanelProps['order']; action: OrderAction }) {
  const staff = useStaff();
  const over = order.totalRub > baseline(order);
  const agrees = over && hasRole(staff, 'ADMIN', 'SELLER') && !isClosed(order.status);

  function agree() {
    const path = { params: { path: { id: order.id } } };
    const body = { version: order.version };
    void action.act(() => unwrap(api.POST('/api/v1/admin/orders/{id}/agree', { ...path, body })));
  }

  return (
    <div className="adm-totals">
      <dl className="adm-kv">
        <dt>{t('admin.order.total')}</dt>
        <dd>
          <b>{formatPrice(order.totalRub, order.totalFrom)}</b>
        </dd>
        {order.preliminaryRub != null && (
          <>
            <dt>{t('admin.order.preliminary')}</dt>
            <dd>{formatRub(order.preliminaryRub)}</dd>
          </>
        )}
        {order.agreedRub != null && (
          <>
            <dt>{t('admin.order.agreed')}</dt>
            <dd>
              {t('admin.order.agreedBy', { sum: formatRub(order.agreedRub), name: order.agreedByName ?? '' })}
            </dd>
          </>
        )}
      </dl>
      {over && <p className="adm-note">{t('admin.order.overBaseline')}</p>}
      {agrees && (
        <Button busy={action.busy} onClick={agree}>
          {t('admin.order.agree', { sum: formatRub(order.totalRub) })}
        </Button>
      )}
    </div>
  );
}

export function WorksPanel(props: PanelProps) {
  const { order, onSaved, onRefresh } = props;
  const action = useOrderAction(onSaved);
  const closed = isClosed(order.status);
  return (
    <section className="adm-section">
      <h2 className="disp adm-h2">{t('admin.order.worksTitle')}</h2>
      {!closed && <Diagnosis {...props} />}
      {closed && order.diagnosis && <p>{order.diagnosis}</p>}
      <ul className="adm-list">
        {order.items.map((item) => (
          <ItemRow key={item.id} order={order} item={item} action={action} />
        ))}
      </ul>
      <Totals order={order} action={action} />
      {!closed && <AddItem order={order} action={action} />}
      <StaleNote action={action} onRefresh={onRefresh} />
    </section>
  );
}
