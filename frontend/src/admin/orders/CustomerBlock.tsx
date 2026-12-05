import { useState } from 'react';
import { Link } from 'react-router';
import { api, unwrap } from '../../api/client';
import type { components } from '../../api/schema';
import { t } from '../../i18n';
import { formatDay } from '../../track/format';
import { Field } from '../../ui/Field';
import { orderPath, statusKey } from './model';

type CustomerLookup = components['schemas']['CustomerLookup'];

/** A full Russian number has 11 digits: look the customer up only then. */
const PHONE_DIGITS = 11;

interface Props {
  phone: string;
  name: string;
  onPhone: (phone: string) => void;
  onName: (name: string) => void;
  errors: Record<string, string>;
}

/** Phone first: a returning customer brings the name and past orders, so the seller asks less. */
export function CustomerBlock({ phone, name, onPhone, onName, errors }: Props) {
  const [found, setFound] = useState<CustomerLookup>();

  async function lookup() {
    if (phone.replace(/\D/g, '').length < PHONE_DIGITS) return;
    try {
      const result = await unwrap(api.POST('/api/v1/admin/customers/lookup', { body: { phone } }));
      setFound(result);
      const known = result.customer?.name;
      if (known && !name) onName(known);
    } catch {
      setFound(undefined);
    }
  }

  const past = found?.orders ?? [];
  return (
    <div className="adm-form">
      <div className="adm-grid2">
        <Field
          label={t('admin.order.phone')}
          type="tel"
          inputMode="tel"
          autoComplete="off"
          value={phone}
          onChange={(e) => onPhone(e.target.value)}
          onBlur={() => void lookup()}
          error={errors.phone}
          required
        />
        <Field
          label={t('admin.order.name')}
          value={name}
          onChange={(e) => onName(e.target.value)}
          error={errors.name}
        />
      </div>
      {found?.customer && past.length > 0 && (
        <div className="adm-note">
          <p>{t('admin.order.returning', { count: past.length })}</p>
          <ul className="adm-past">
            {past.map((order) => (
              <li key={order.id}>
                <Link to={orderPath(order.id)}>{order.number}</Link> · {order.deviceName} ·{' '}
                {t(statusKey(order.status))} · {formatDay(order.createdAt)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
