import { useEffect, useRef, useState } from 'react';
import { Route, Routes, useLocation, useNavigate } from 'react-router';
import { t } from '../i18n';
import { LcdLoader, LcdLogo } from '../ui/LcdLogo';
import { useDelayed } from '../ui/useDelayed';
import { useBackButton } from './buttons';
import { TG_ROOT, TgContext, useTelegram } from './context';
import { NewRequestScreen } from './NewRequestScreen';
import { OrderScreen } from './OrderScreen';
import { OrdersScreen } from './OrdersScreen';
import { loadTelegram, prepare, setInitData, type TgWebApp } from './telegram';
import './tg.css';

/** Inner screens get Telegram's Back button; it always leads to "My orders". */
function Screens() {
  const app = useTelegram();
  const navigate = useNavigate();
  const location = useLocation();
  const inner = location.pathname.replace(/\/$/, '') !== TG_ROOT;
  useBackButton(app, inner, () => void navigate(TG_ROOT));
  return (
    <Routes>
      <Route index element={<OrdersScreen />} />
      <Route path="o/:code" element={<OrderScreen />} />
      <Route path="new" element={<NewRequestScreen />} />
      <Route path="*" element={<OrdersScreen />} />
    </Routes>
  );
}

/** Opened outside Telegram: the launch data is missing, so nothing can be shown. */
function OutsideTelegram() {
  return (
    <main className="tg tg-outside">
      <LcdLogo size={56} />
      <h1 className="disp tg-title">{t('tg.title')}</h1>
      <p>{t('tg.outside')}</p>
    </main>
  );
}

/** A receipt QR code opens the app with startapp=<code>: go to that order, the list stays behind it. */
function useStartOrder(app: TgWebApp | null) {
  const navigate = useNavigate();
  const done = useRef(false);
  useEffect(() => {
    if (!app || done.current) return;
    done.current = true;
    const code = app.initDataUnsafe.start_param;
    if (code) void navigate(`${TG_ROOT}/o/${encodeURIComponent(code)}`);
  }, [app, navigate]);
}

function Started({ app }: { app: TgWebApp }) {
  useStartOrder(app);
  return (
    <TgContext.Provider value={app}>
      <main className="tg">
        <Screens />
      </main>
    </TgContext.Provider>
  );
}

export function TgApp() {
  const [app, setApp] = useState<TgWebApp | null | undefined>(undefined);
  const waiting = useDelayed(app === undefined);

  useEffect(() => {
    let active = true;
    void loadTelegram().then((loaded) => {
      if (!active) return;
      if (loaded && loaded.initData) {
        setInitData(loaded.initData);
        prepare(loaded);
        setApp(loaded);
      } else setApp(null);
    });
    return () => {
      active = false;
    };
  }, []);

  if (app === undefined) return waiting ? <LcdLoader fullscreen /> : null;
  if (app === null) return <OutsideTelegram />;
  return <Started app={app} />;
}
