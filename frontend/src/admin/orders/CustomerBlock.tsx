import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { api, unwrap } from '../../api/client';
import type { components } from '../../api/schema';
import { t } from '../../i18n';
import { formatDay } from '../../track/format';
import { Field } from '../../ui/Field';
import { fullPhone, isNationalComplete, nationalOf } from '../../ui/phone';
import { PhoneField } from '../../ui/PhoneField';
import { orderPath, statusKey } from './model';

type CustomerLookup = components['schemas']['CustomerLookup'];

async function findCustomer(phone: string): Promise<CustomerLookup | undefined> {
  try {
    return await unwrap(api.POST('/api/v1/admin/customers/lookup', { body: { phone } }));
  } catch {
    return undefined;
  }
}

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
  // The last number looked up: the 10th digit and the blur after it ask the server once.
  const looked = useRef('');

  function show(result: CustomerLookup | undefined) {
    setFound(result);
    const known = result?.customer?.name;
    if (known && !name) onName(known);
  }

  async function lookup(full: string) {
    if (!isNationalComplete(nationalOf(full)) || looked.current === full) return;
    looked.current = full;
    show(await findCustomer(full));
  }

  // A phone filled in from a site request shows the customer's past orders right away.
  useEffect(() => {
    if (!isNationalComplete(nationalOf(phone))) return;
    looked.current = phone;
    let live = true;
    void findCustomer(phone).then((result) => {
      if (live) show(result);
    });
    return () => {
      live = false;
    };
    // Only the phone the form opened with; typing is handled in changePhone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function changePhone(digits: string) {
    const full = digits === '' ? '' : fullPhone(digits);
    onPhone(full);
    if (isNationalComplete(digits)) void lookup(full);
  }

  const past = found?.orders ?? [];
  return (
    <div className="adm-form">
      <div className="adm-grid2">
        <PhoneField
          label={t('admin.order.phone')}
          autoComplete="off"
          value={nationalOf(phone)}
          onChange={changePhone}
          onBlur={() => void lookup(phone)}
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
