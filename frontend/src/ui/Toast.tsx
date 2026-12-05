import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { t } from '../i18n';
import './toast.css';

/** How long an error stays on screen. */
export const TOAST_MS = 5000;

interface ToastApi {
  /** Shows [text] at the bottom of the screen; a new error replaces the previous one. */
  showError: (text: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

interface Shown {
  id: number;
  text: string;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<Shown | null>(null);
  const nextId = useRef(1);

  const showError = useCallback((text: string) => {
    setShown({ id: nextId.current++, text });
  }, []);

  useEffect(() => {
    if (!shown) return;
    const timer = window.setTimeout(() => setShown(null), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [shown]);

  const value = useMemo(() => ({ showError }), [showError]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-zone" aria-live="assertive">
        {shown && (
          <div className="toast cut" role="alert" key={shown.id}>
            <span className="toast-text">{shown.text}</span>
            <button
              type="button"
              className="toast-close"
              aria-label={t('common.close')}
              onClick={() => setShown(null)}
            >
              <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                <path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="2" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast must be used inside ToastProvider');
  return api;
}
