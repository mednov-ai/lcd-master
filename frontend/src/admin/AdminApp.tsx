import type { ReactNode } from 'react';
import { Route, Routes } from 'react-router';
import { t } from '../i18n';
import { LcdLoader } from '../ui/LcdLogo';
import { useDelayed } from '../ui/useDelayed';
import { AuthProvider, useAuth } from './auth/auth';
import { LoginPage } from './auth/LoginPage';
import { PasswordChangePage } from './auth/PasswordChangePage';
import { sectionRoles } from './shell/access';
import { RequireRole, Shell } from './shell/Shell';
import { OrdersPage } from './orders/OrdersPage';
import { NewOrderPage } from './orders/NewOrderPage';
import { OrderPage } from './orders/OrderPage';
import { RequestsPage } from './requests/RequestsPage';
import { StaffPage } from './staff/StaffPage';
import { SecurityPage } from './security/SecurityPage';
import { ReceiptPage } from './receipt/ReceiptPage';
import './admin.css';

function PricesPage() {
  return (
    <section className="adm-page">
      <h1 className="disp adm-title">{t('admin.menu.prices')}</h1>
      <p className="stub">{t('admin.prices.stub')}</p>
    </section>
  );
}

function guarded(path: string, page: ReactNode) {
  return <RequireRole roles={sectionRoles(path)}>{page}</RequireRole>;
}

/** Signed-in routes under /admin; the sign-in replaces them on the same address until it is done. */
function Gate() {
  const { state } = useAuth();
  const waiting = useDelayed(state === undefined);
  if (state === undefined) return waiting ? <LcdLoader fullscreen /> : null;
  if (state.stage !== 'FULL') return <LoginPage />;
  if (state.mustChangePassword) return <PasswordChangePage />;
  return (
    <Routes>
      <Route path="orders/:id/receipt" element={<ReceiptPage />} />
      <Route element={<Shell />}>
        <Route index element={<OrdersPage />} />
        <Route path="orders/new" element={guarded('orders/new', <NewOrderPage />)} />
        <Route path="orders/:id" element={<OrderPage />} />
        <Route path="requests" element={guarded('requests', <RequestsPage />)} />
        <Route path="prices" element={<PricesPage />} />
        <Route path="staff" element={guarded('staff', <StaffPage />)} />
        <Route path="security" element={<SecurityPage />} />
        <Route path="*" element={<OrdersPage />} />
      </Route>
    </Routes>
  );
}

export function AdminApp() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}
