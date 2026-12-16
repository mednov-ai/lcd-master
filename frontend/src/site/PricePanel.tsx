import { useState } from 'react';
import type { Query } from '../api/hooks';
import { t } from '../i18n';
import { Button } from '../ui/Button';
import { ContactMaster } from './ContactMaster';
import { LcdLoader } from '../ui/LcdLogo';
import { PanelList } from './PanelList';
import { splitRows, type ModelPrices } from './prices';
import { RepairPhoto } from './RepairPhoto';
import { RepairPoint } from './RepairPoint';
import { Symptoms } from './Symptoms';

interface PricePanelProps {
  slug: string | undefined;
  prices: Query<ModelPrices | null>;
  picked: string[];
  onToggle: (serviceId: string) => void;
  onOtherModel: () => void;
  /** Grows each time a service is ticked: the "Book" buttons glint once (the next step is there). */
  nudge: number;
}

interface SideProps {
  data: ModelPrices;
  picked: string[];
  onSymptom: (serviceId: string) => void;
  onOtherModel: () => void;
}

/** The model, the way back to the search, "What happened?", asking the master and where the repair is done. */
function PanelSide({ data, picked, onSymptom, onOtherModel }: SideProps) {
  return (
    <div className="panel__side">
      <div className="panel__head" key={data.slug}>
        <span className="panel__eyebrow">{t('site.panel.pricesLabel')}</span>
        <h2 className="panel__model">{data.name}</h2>
        <small>{data.brand}</small>
      </div>
      <button type="button" className="panel__change" onClick={onOtherModel}>
        {t('site.panel.change')}
      </button>
      <Symptoms services={data.services} picked={picked} onPick={onSymptom} />
      <ContactMaster model={data.name} services={data.services} picked={picked} />
      <div className="panel__notes">
        <p className="panel__note">{t('site.panel.note')}</p>
        <RepairPoint className="panel__where" />
        <p className="panel__note">{t('site.panel.intake')}</p>
      </div>
    </div>
  );
}

/** "All repairs" of one model: opened by the visitor or by a symptom; another model starts closed. */
function useMore(slug: string | undefined) {
  const [more, setMore] = useState<{ slug?: string; open: boolean }>({ open: false });
  const open = more.slug === slug && more.open;
  const setOpen = (value: boolean) => setMore({ slug, open: value });
  return { open, setOpen };
}

/** Prices of the chosen model; the logo animation only while really waiting. */
export function PricePanel({ slug, prices, picked, onToggle, onOtherModel, nudge }: PricePanelProps) {
  const more = useMore(slug);
  const current = prices.data && prices.data.slug === slug ? prices.data : undefined;
  if (!slug) return null;

  if (current) {
    // A symptom of a service under "All repairs" opens the list, so the ticked row is on view.
    const pickSymptom = (serviceId: string) => {
      const hidden = splitRows(current.services).more.some((s) => s.serviceId === serviceId);
      if (hidden && !picked.includes(serviceId)) more.setOpen(true);
      onToggle(serviceId);
    };
    return (
      <div className="panel cut" aria-live="polite">
        <PanelSide data={current} picked={picked} onSymptom={pickSymptom} onOtherModel={onOtherModel} />
        <PanelList
          data={current}
          picked={picked}
          onToggle={onToggle}
          moreOpen={more.open}
          onMoreToggle={more.setOpen}
          nudge={nudge}
        />
        <RepairPhoto deviceType={current.deviceType} />
      </div>
    );
  }
  if (prices.error)
    return (
      <div className="panel panel--state cut">
        <span>{t('site.panel.failed')}</span>
        <Button variant="dark" onClick={prices.reload}>
          {t('site.panel.retry')}
        </Button>
      </div>
    );
  if (prices.showLoader)
    return (
      <div className="panel panel--state cut">
        <LcdLoader text={t('site.panel.loading')} size={60} />
      </div>
    );
  return null;
}
