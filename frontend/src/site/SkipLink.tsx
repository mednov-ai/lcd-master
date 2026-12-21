import type { MouseEvent } from 'react';
import { t } from '../i18n';
import { ANCHORS } from './contacts';

/**
 * "To the model search": the first Tab stop of the home page, seen only in focus. A keyboard visitor
 * gets to the search without walking the header (specs/price-finder).
 */
export function SkipLink({ onGo }: { onGo: () => void }) {
  const go = (event: MouseEvent) => {
    event.preventDefault();
    onGo();
  };
  return (
    <a className="skip-link" href={`#${ANCHORS.prices}`} onClick={go}>
      {t('site.skipToSearch')}
    </a>
  );
}
