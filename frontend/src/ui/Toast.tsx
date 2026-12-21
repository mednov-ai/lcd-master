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

/** The shortest time a toast stays on screen. */
export const TOAST_MS = 5000;
/** The longest time: after it even a long text hides itself. */
export const TOAST_MAX_MS = 12_000;
/** Reading time for one character of the text. */
export const TOAST_MS_PER_CHAR = 60;

/** The longest the going-out may take: the node is removed then even if no transition end came. */
export const TOAST_LEAVE_MS = 300;

/** A longer text stays longer: 60 ms a character, from 5 to 12 seconds. */
export function toastMs(text: string): number {
  return Math.min(TOAST_MAX_MS, Math.max(TOAST_MS, text.length * TOAST_MS_PER_CHAR));
}

export interface ErrorOptions {
  /**
   * Do not hide by the timer: the text says what to do next and must not vanish unread (a version
   * conflict). It goes away by the cross, by Esc or when the next toast comes.
   */
  sticky?: boolean;
}

interface ToastApi {
  /** Shows [text] at the bottom of the screen; a new error replaces the previous one. */
  showError: (text: string, options?: ErrorOptions) => void;
  /** Shows a short confirmation ("Saved") in the same place; it hides itself like an error. */
  showMessage: (text: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

interface Shown {
  id: number;
  text: string;
  info: boolean;
  sticky: boolean;
  /** Going out: still in the page while the transition of toast.css runs. */
  leaving: boolean;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<Shown | null>(null);
  const nextId = useRef(1);

  const showError = useCallback((text: string, options?: ErrorOptions) => {
    setShown({ id: nextId.current++, text, info: false, sticky: options?.sticky ?? false, leaving: false });
  }, []);

  const showMessage = useCallback((text: string) => {
    setShown({ id: nextId.current++, text, info: true, sticky: false, leaving: false });
  }, []);

  /** Starts the going-out of the toast on screen; a toast that came meanwhile is left alone. */
  const leave = useCallback((id: number) => {
    setShown((now) => (now && now.id === id ? { ...now, leaving: true } : now));
  }, []);

  const remove = useCallback((id: number) => {
    setShown((now) => (now && now.id === id ? null : now));
  }, []);

  useEffect(() => {
    if (!shown) return;
    const id = shown.id;
    if (shown.leaving) {
      const timer = window.setTimeout(() => remove(id), TOAST_LEAVE_MS);
      return () => window.clearTimeout(timer);
    }
    if (!shown.sticky) {
      const timer = window.setTimeout(() => leave(id), toastMs(shown.text));
      return () => window.clearTimeout(timer);
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') leave(id);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [shown, leave, remove]);

  const value = useMemo(() => ({ showError, showMessage }), [showError, showMessage]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-zone" aria-live="assertive">
        {shown && (
          <div
            className={shown.info ? 'toast toast--info cut' : 'toast cut'}
            role={shown.info ? 'status' : 'alert'}
            key={shown.id}
            data-leaving={shown.leaving ? '' : undefined}
            onTransitionEnd={(event) => {
              if (shown.leaving && event.target === event.currentTarget) remove(shown.id);
            }}
          >
            <span className="toast-text">{shown.text}</span>
            <button
              type="button"
              className="toast-close"
              aria-label={t('common.close')}
              onClick={() => leave(shown.id)}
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
