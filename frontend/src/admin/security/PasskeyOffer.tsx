import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import { useAuth, useStaff } from '../auth/auth';
import { useState } from 'react';
import { useLocation } from 'react-router';
import { useAddPasskey } from './useAddPasskey';

/** "Later" hides the offer until the next sign-in; the sign-in clears it. */
const LATER_KEY = 'lcd.passkeyOfferLater';

function laterChosen(): boolean {
  try {
    return window.sessionStorage.getItem(LATER_KEY) === '1';
  } catch {
    return false;
  }
}

function rememberLater(value: boolean) {
  try {
    if (value) window.sessionStorage.setItem(LATER_KEY, '1');
    else window.sessionStorage.removeItem(LATER_KEY);
  } catch {
    // Storage is off (private mode): the offer just comes back after a reload.
  }
}

/** A new sign-in asks again. */
export function forgetLater() {
  rememberLater(false);
}

/**
 * Offer above every admin page for an employee without passkeys: one press creates one.
 * Security has its own "Add a passkey" button, so the offer is not repeated there.
 */
export function PasskeyOffer() {
  const staff = useStaff();
  const { refresh } = useAuth();
  const [later, setLater] = useState(laterChosen);
  const onSecurity = useLocation().pathname.endsWith('/admin/security');
  const { supported, add, busy } = useAddPasskey(refresh);
  if (staff.passkeys > 0 || !supported || later || onSecurity) return null;
  return (
    <div className="adm-note adm-offer" role="region" aria-label={t('admin.security.passkeys')}>
      <span>{t('admin.security.offer')}</span>
      <span className="adm-offer__actions">
        <Button busy={busy} onClick={() => void add()}>
          {t('admin.security.offerCreate')}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            rememberLater(true);
            setLater(true);
          }}
        >
          {t('admin.security.offerLater')}
        </Button>
      </span>
    </div>
  );
}
