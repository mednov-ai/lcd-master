import { useCallback } from 'react';
import { useSubmit, type Submit } from '../../api/hooks';
import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import type { OrderView } from './model';

export interface PanelProps {
  order: OrderView;
  /** The server answered with the changed order. */
  onSaved: (order: OrderView) => void;
  /** Load the order again after someone else changed it; the panel keeps what was typed. */
  onRefresh: () => void;
}

export interface OrderAction extends Submit {
  /** Runs [call]; true when the order was saved. */
  act: (call: () => Promise<OrderView>) => Promise<boolean>;
}

/** One change of the order: busy flag, field errors, version conflict, and the saved order passed up. */
export function useOrderAction(onSaved: (order: OrderView) => void): OrderAction {
  const submit = useSubmit();
  const { run } = submit;
  const act = useCallback(
    async (call: () => Promise<OrderView>) => {
      const saved = await run(call);
      if (!saved) return false;
      onSaved(saved);
      return true;
    },
    [run, onSaved],
  );
  return { ...submit, act };
}

/** Someone saved the order first: the typed text stays, "Refresh" loads the new version. */
export function StaleNote({ action, onRefresh }: { action: Submit; onRefresh: () => void }) {
  if (!action.stale) return null;
  return (
    <div className="adm-note adm-note--alert" role="alert">
      <span>{t('admin.order.stale')}</span>
      <Button
        variant="dark"
        onClick={() => {
          action.clearErrors();
          onRefresh();
        }}
      >
        {t('admin.order.refresh')}
      </Button>
    </div>
  );
}
