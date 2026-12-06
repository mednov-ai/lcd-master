/** The little of Yandex Maps JS API 3 the site uses: a static map with HTML markers. */
interface YMapLocation {
  center: [number, number];
  zoom: number;
}

interface YMapEntity {
  addChild(child: unknown): void;
  update(props: { location: YMapLocation }): void;
  destroy(): void;
}

export interface YMaps3 {
  ready: Promise<void>;
  YMap: new (element: HTMLElement, props: { location: YMapLocation; behaviors: string[] }) => YMapEntity;
  YMapDefaultSchemeLayer: new () => unknown;
  YMapDefaultFeaturesLayer: new () => unknown;
  YMapMarker: new (props: { coordinates: [number, number] }, element: HTMLElement) => unknown;
}

declare global {
  interface Window {
    ymaps3?: YMaps3;
  }
}

const SCRIPT = 'https://api-maps.yandex.ru/v3/';
let loading: Promise<YMaps3> | undefined;

/** Loads the API once per page; rejects when the script does not load (the page then shows the widget). */
export function loadYandexMaps(key: string): Promise<YMaps3> {
  if (loading) return loading;
  loading = new Promise<YMaps3>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `${SCRIPT}?apikey=${encodeURIComponent(key)}&lang=ru_RU`;
    script.onload = () => {
      const api = window.ymaps3;
      if (!api) {
        reject(new Error('ymaps3 missing'));
        return;
      }
      api.ready.then(() => resolve(api), reject);
    };
    script.onerror = () => reject(new Error('ymaps3 failed'));
    document.head.appendChild(script);
  });
  loading.catch(() => {
    loading = undefined;
  });
  return loading;
}

/** Map widget address without a key: both points as standard markers. */
export function widgetUrl(
  lon: number,
  lat: number,
  zoom: number,
  points: { lon: number; lat: number }[],
): string {
  const marks = points.map((p, i) => `${p.lon},${p.lat},pm2rdl${i + 1}`).join('~');
  return `https://yandex.ru/map-widget/v1/?ll=${lon},${lat}&z=${zoom}&pt=${marks}`;
}
