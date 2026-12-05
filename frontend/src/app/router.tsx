import { createBrowserRouter, Outlet } from 'react-router';
import { ToastProvider } from '../ui/Toast';
import { HomePage } from '../site/HomePage';
import { NotFound, RouteError, RouteLoading } from './RouteStates';

/**
 * Four parts of one SPA (design.md): the public site is in the main bundle,
 * the tracking page, the admin and the Telegram mini app are lazy chunks.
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
          path: 'admin/*',
          lazy: async () => ({ Component: (await import('../admin/AdminApp')).AdminApp }),
        },
        {
          path: 'tg/*',
          lazy: async () => ({ Component: (await import('../tg/TgApp')).TgApp }),
        },
        { path: '*', element: <NotFound /> },
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL.replace(/\/$/, '') },
);
