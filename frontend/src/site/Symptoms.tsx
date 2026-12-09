import { useId } from 'react';
import { t } from '../i18n';
import { symptomsOf, type PublicPrice } from './prices';

interface SymptomsProps {
  services: PublicPrice[];
  picked: string[];
  /** Ticks or unticks the service of the symptom. */
  onPick: (serviceId: string) => void;
}

/** "What happened?": symptoms the admin set on services; a press ticks the service, another unticks it. */
export function Symptoms({ services, picked, onPick }: SymptomsProps) {
  const askId = useId();
  const list = symptomsOf(services);
  if (list.length === 0) return null;
  return (
    <div className="symptoms" role="group" aria-labelledby={askId}>
      <p className="symptoms__ask" id={askId}>
        {t('site.panel.ask')}
      </p>
      <div className="symptoms__list">
        {list.map((symptom) => {
          const on = picked.includes(symptom.serviceId);
          return (
            <button
              key={symptom.serviceId}
              type="button"
              className={on ? 'cut is-on' : 'cut'}
              aria-pressed={on}
              onClick={() => onPick(symptom.serviceId)}
            >
              {symptom.text}
            </button>
          );
        })}
      </div>
    </div>
  );
}
