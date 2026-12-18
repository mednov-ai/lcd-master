import { useEffect, type ReactNode } from 'react';
import { Route, Routes } from 'react-router';
import { t } from '../i18n';
import { LcdLoader } from '../ui/LcdLogo';
import { useDelayed } from '../ui/useDelayed';
import { AuthProvider, useAuth } from './auth/auth';
import { LoginPage } from './auth/LoginPage';
import { PasswordChangePage } from './auth/PasswordChangePage';
import { sectionRoles } from './shell/access';
import { MorePage } from './shell/MorePage';
import { RequireRole, Shell } from './shell/Shell';
import { OrdersPage } from './orders/OrdersPage';
import { NewOrderPage } from './orders/NewOrderPage';
import { OrderPage } from './orders/OrderPage';
import { NewRequestPage } from './requests/NewRequestPage';
import { RemindersPage } from './requests/RemindersPage';
import { RequestsPage } from './requests/RequestsPage';
import { SpeedPage } from './speed/SpeedPage';
import { TemplatesPage } from './templates/TemplatesPage';
import { StaffPage } from './staff/StaffPage';
import { installAdminManifest } from './security/push';
import { SecurityPage } from './security/SecurityPage';
import { ReceiptPage } from './receipt/ReceiptPage';
import { CatalogPage } from './prices/CatalogPage';
import { ServicesPage } from './prices/ServicesPage';
import { FavoritesPage } from './prices/FavoritesPage';
import { SearchWordsPage } from './prices/SearchWordsPage';
import { TariffsPage } from './prices/TariffsPage';
import { SheetPage } from './prices/sheet/SheetPage';
import { useThemeSync } from './theme/theme';
import './admin.css';
import './theme/dark.css';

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
        <Route path="requests/new" element={guarded('requests/new', <NewRequestPage />)} />
        <Route path="requests/reminders" element={guarded('requests/reminders', <RemindersPage />)} />
        <Route path="speed" element={guarded('speed', <SpeedPage />)} />
        <Route path="templates" element={guarded('templates', <TemplatesPage />)} />
        <Route path="prices" element={<CatalogPage />} />
        <Route path="prices/services" element={<ServicesPage />} />
        <Route path="prices/favorites" element={<FavoritesPage />} />
        <Route path="prices/search" element={<SearchWordsPage />} />
        <Route path="prices/sheet" element={<SheetPage />} />
        <Route path="prices/models/:id" element={<TariffsPage />} />
        <Route path="staff" element={guarded('staff', <StaffPage />)} />
        <Route path="security" element={<SecurityPage />} />
        <Route path="more" element={<MorePage />} />
        <Route path="*" element={<OrdersPage />} />
      </Route>
    </Routes>
  );
}

export function AdminApp() {
  // The admin, not the site, is what an employee adds to the home screen to get notifications.
  useEffect(() => installAdminManifest(t('admin.push.appTitle')), []);
  useThemeSync();
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}
