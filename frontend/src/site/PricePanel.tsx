import { useEffect, useRef, useState } from 'react';
import type { Query } from '../api/hooks';
import { t } from '../i18n';
import { Button } from '../ui/Button';
import { ContactMaster } from './ContactMaster';
import { LcdLoader } from '../ui/LcdLogo';
import { PanelList } from './PanelList';
import { splitRows, type ModelPrices } from './prices';
import { RepairPhoto } from './RepairPhoto';
import { RepairPoint } from './RepairPoint';
import type { TitleFocus } from './selection';
import { Symptoms } from './Symptoms';

interface PricePanelProps {
  slug: string | undefined;
  prices: Query<ModelPrices | null>;
  picked: string[];
  onToggle: (serviceId: string) => void;
  onOtherModel: () => void;
  /** Grows each time a service is ticked: the "Book" buttons glint once (the next step is there). */
  nudge: number;
  /** The model picked in the search: its heading takes the keyboard focus once, when the prices come. */
  titleFocus: TitleFocus;
}

interface HeadProps {
  data: ModelPrices;
  onOtherModel: () => void;
  titleFocus: TitleFocus;
}

/** The model and the way back to the search. */
function PanelHead({ data, onOtherModel, titleFocus }: HeadProps) {
  const title = useRef<HTMLHeadingElement>(null);
  const wanted = titleFocus.slug === data.slug;
  const done = titleFocus.done;
  useEffect(() => {
    if (!wanted) return;
    // The page already scrolls to the prices: the focus must not scroll it once more.
    title.current?.focus({ preventScroll: true });
    done();
  }, [wanted, done]);
  return (
    <div className="panel__top">
      <div className="panel__head" key={data.slug}>
        <span className="panel__eyebrow">{t('site.panel.pricesLabel')}</span>
        <h2 className="panel__model" tabIndex={-1} ref={title}>
          {data.name}
        </h2>
        <small>{data.brand}</small>
      </div>
      <button type="button" className="panel__change" onClick={onOtherModel}>
        {t('site.panel.change')}
      </button>
    </div>
  );
}

/** Where the repair is done and how the price is settled. */
function PanelNotes() {
  return (
    <div className="panel__notes">
      <p className="panel__note">{t('site.panel.note')}</p>
      <RepairPoint className="panel__where" />
      <p className="panel__note">{t('site.panel.intake')}</p>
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
export function PricePanel(props: PricePanelProps) {
  const { slug, prices, picked, onToggle, onOtherModel, nudge, titleFocus } = props;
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
    // The order of the markup is the order of the screen and of the keyboard on any width:
    // the model, "What happened?", the prices, asking the master, the notes, the photo.
    return (
      <div className="panel cut" aria-live="polite">
        <PanelHead data={current} onOtherModel={onOtherModel} titleFocus={titleFocus} />
        <Symptoms services={current.services} picked={picked} onPick={pickSymptom} />
        <PanelList
          data={current}
          picked={picked}
          onToggle={onToggle}
          moreOpen={more.open}
          onMoreToggle={more.setOpen}
          nudge={nudge}
        />
        <ContactMaster model={current.name} services={current.services} picked={picked} />
        <PanelNotes />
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
