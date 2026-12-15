import { createBrowserRouter, Outlet } from 'react-router';
import { ToastProvider } from '../ui/Toast';
import { PRIVACY_PATH } from '../site/contacts';
import { HomePage } from '../site/HomePage';
import { NotFound, RouteError, RouteLoading } from './RouteStates';

/**
 * Three parts of one SPA (design.md): the public site is in the main bundle,
 * the tracking page and the admin are lazy chunks.
 */
function Root() {
  return (
    <ToastProvider>
      <Outlet />
    </ToastProvider>
  );
}

export const router = createBrowserRouter(
  [
    {
      element: <Root />,
      errorElement: <RouteError />,
      hydrateFallbackElement: <RouteLoading />,
      children: [
        { index: true, element: <HomePage /> },
        {
          path: 'o/:code',
          lazy: async () => ({ Component: (await import('../track/TrackPage')).TrackPage }),
        },
        {
          path: PRIVACY_PATH,
          lazy: async () => ({ Component: (await import('../site/legal/PrivacyPage')).PrivacyPage }),
        },
        {
          path: 'admin/*',
          lazy: async () => ({ Component: (await import('../admin/AdminApp')).AdminApp }),
        },
        { path: '*', element: <NotFound /> },
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL.replace(/\/$/, '') },
);
