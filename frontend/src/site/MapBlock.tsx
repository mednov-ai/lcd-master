import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { ANCHORS, PICK_POINT_EVENT, POINTS } from './contacts';
import { pointText } from './RepairPoint';
import { loadYandexMaps, widgetUrl } from './yandexMaps';
import { revealRef } from './reveal';

/** Zoom 15 keeps both points (about 400 m apart) in view (AGENTS.md: the map is static). */
const ZOOM = 15;
/** Wider than this the address list lies over the map, so the center moves left of the points. */
const WIDE_PX = 760;
const WIDE_SHIFT = 0.005;
const BOTTOM_SHIFT = 0.0005;

interface View {
  lon: number;
  lat: number;
}

function view(wide: boolean): View {
  const lon = (POINTS[0].lon + POINTS[1].lon) / 2 - (wide ? WIDE_SHIFT : 0);
  const lat = (POINTS[0].lat + POINTS[1].lat) / 2 - BOTTOM_SHIFT;
  return { lon, lat };
}

/** Tracks whether the map box is wider than the breakpoint. */
function useWide(box: React.RefObject<HTMLDivElement | null>): boolean {
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setWide(el.clientWidth > WIDE_PX));
    observer.observe(el);
    return () => observer.disconnect();
  }, [box]);
  return wide;
}

/** Yandex Maps JS API 3 with brand pins; [onFail] switches the block to the widget. */
function ApiMap({
  apiKey,
  wide,
  active,
  onPick,
  onFail,
}: {
  apiKey: string;
  wide: boolean;
  active: number;
  onPick: (i: number) => void;
  onFail: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<{ update: (p: { location: { center: [number, number]; zoom: number } }) => void }>(null);
  const pins = useRef<HTMLElement[]>([]);
  const pick = useRef(onPick);
  const fail = useRef(onFail);
  const wideNow = useRef(wide);

  useEffect(() => {
    pick.current = onPick;
    fail.current = onFail;
    wideNow.current = wide;
  });

  useEffect(() => {
    let destroyed = false;
    let created: { destroy: () => void } | undefined;
    loadYandexMaps(apiKey).then(
      (api) => {
        if (destroyed || !host.current) return;
        const start = view(wideNow.current);
        const ymap = new api.YMap(host.current, {
          location: { center: [start.lon, start.lat], zoom: ZOOM },
          behaviors: [],
        });
        ymap.addChild(new api.YMapDefaultSchemeLayer());
        ymap.addChild(new api.YMapDefaultFeaturesLayer());
        pins.current = POINTS.map((point, i) => {
          const pin = document.createElement('button');
          pin.type = 'button';
          pin.className = 'pin';
          const label = document.createElement('span');
          label.textContent = pointText(point.org, 'title');
          pin.append(label, document.createElement('i'));
          pin.onclick = () => pick.current(i);
          ymap.addChild(new api.YMapMarker({ coordinates: [point.lon, point.lat] }, pin));
          return pin;
        });
        map.current = ymap;
        created = ymap;
      },
      () => fail.current(),
    );
    return () => {
      destroyed = true;
      created?.destroy();
    };
  }, [apiKey]);

  useEffect(() => {
    const v = view(wide);
    map.current?.update({ location: { center: [v.lon, v.lat], zoom: ZOOM } });
  }, [wide]);

  useEffect(() => {
    pins.current.forEach((pin, i) => pin.classList.toggle('is-on', i === active));
  }, [active]);

  return <div className="map__api" ref={host} />;
}

/** No key: the Yandex widget under a shield, so it stays a picture (no drag, zoom or ad clicks). */
function WidgetMap({ wide }: { wide: boolean }) {
  const v = view(wide);
  return (
    <>
      <iframe
        className="map__frame"
        title={t('site.map.frame')}
        loading="lazy"
        tabIndex={-1}
        src={widgetUrl(v.lon, v.lat, ZOOM, POINTS)}
      />
      <div className="map__shield" aria-hidden="true" />
      <span className="stub map__key">{t('site.map.keyStub')}</span>
    </>
  );
}

/** The point another block asked to mark (the "repairs at" link), as an index into POINTS. */
function usePickedPoint(setActive: (i: number) => void) {
  useEffect(() => {
    const onPick = (e: Event) => {
      const org = (e as CustomEvent<string>).detail;
      setActive(POINTS.findIndex((point) => point.org === org));
    };
    window.addEventListener(PICK_POINT_EVENT, onPick);
    return () => window.removeEventListener(PICK_POINT_EVENT, onPick);
  }, [setActive]);
}

/** Both points on a static map, with addresses and route links that work even without the map. */
export function MapBlock({ apiKey }: { apiKey: string | null | undefined }) {
  const box = useRef<HTMLDivElement>(null);
  const wide = useWide(box);
  const [active, setActive] = useState(-1);
  const [failed, setFailed] = useState(false);
  usePickedPoint(setActive);
  const useApi = Boolean(apiKey) && !failed;

  return (
    <section className="where" id={ANCHORS.addresses} ref={revealRef}>
      <h2 className="big">{t('site.map.title')}</h2>
      <div className="map cut" ref={box}>
        <ul className="map__list cut">
          {POINTS.map((point, i) => (
            <li key={point.org} className={i === active ? 'map__pt is-on' : 'map__pt'}>
              <button type="button" aria-pressed={i === active} onClick={() => setActive(i)}>
                <span className="tri" aria-hidden="true" />
                <span>
                  <h3>{pointText(point.org, 'title')}</h3>
                  <p>{pointText(point.org, 'address')}</p>
                  {pointText(point.org, 'note') && <p>{pointText(point.org, 'note')}</p>}
                  <p className="map__offer">{pointText(point.org, 'offer')}</p>
                </span>
              </button>
              <a href={point.route} target="_blank" rel="noopener noreferrer">
                {t('site.map.route')}
              </a>
            </li>
          ))}
        </ul>
        {useApi && apiKey ? (
          <ApiMap
            apiKey={apiKey}
            wide={wide}
            active={active}
            onPick={setActive}
            onFail={() => setFailed(true)}
          />
        ) : (
          <WidgetMap wide={wide} />
        )}
      </div>
    </section>
  );
}
