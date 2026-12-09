import type { ReactNode, Ref } from 'react';
import { t } from '../i18n';
import { ANCHORS } from './contacts';

interface PricesBlockProps {
  /** A model is chosen: the prices are open. */
  open: boolean;
  /** The closed bar leads back to the search field. */
  onBar: () => void;
  blockRef: Ref<HTMLElement>;
  children: ReactNode;
}

/**
 * Prices under the first screen: a slim bar until a model is chosen, then the panel opens
 * (grid rows 0fr to 1fr, no height measured in code).
 */
export function PricesBlock({ open, onBar, blockRef, children }: PricesBlockProps) {
  return (
    <section ref={blockRef} className="prices" id={ANCHORS.prices} data-open={open}>
      {!open && (
        <div className="wrap">
          <button type="button" className="prices__bar cut" onClick={onBar}>
            <span className="prices__bar-title">{t('site.prices.barTitle')}</span>
            <span className="prices__bar-text">{t('site.prices.barText')}</span>
            <span className="prices__bar-go">{t('site.prices.barGo')}</span>
          </button>
        </div>
      )}
      <div className="prices__body" inert={!open}>
        <div className="prices__clip">
          <div className="wrap">{children}</div>
        </div>
      </div>
    </section>
  );
}
