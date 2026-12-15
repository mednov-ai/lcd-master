/** Both points and the phones (AGENTS.md "What we know"); titles and notes are in ru.json site.points. */
export interface Point {
  /** Organization id on Yandex Maps: reviews and ratings come by it. */
  org: '7858604854' | '160362000865';
  lon: number;
  lat: number;
  route: string;
  /** What the point does: repairs, or accessories and screen protectors (texts in site.points.<org>.offer). */
  offer: 'repair' | 'shop';
}

export const POINTS: Point[] = [
  {
    org: '7858604854',
    lon: 37.482117,
    lat: 55.900786,
    route: 'https://yandex.ru/maps/-/CHVZuT6U',
    offer: 'repair',
  },
  {
    org: '160362000865',
    lon: 37.48067,
    lat: 55.89728,
    route: 'https://yandex.ru/maps/-/CHVZuP~2',
    offer: 'shop',
  },
];

/** The only point that takes devices in for repair. */
export const REPAIR_POINT = POINTS.find((point) => point.offer === 'repair') ?? POINTS[0];

/** Event that asks the map block to mark a point (detail: its org id). */
export const PICK_POINT_EVENT = 'lcd:pick-point';

export const PHONES = ['+79636564312', '+79686102010', '+79253586689'];

export const MAIN_PHONE = PHONES[0];

/** Path of the personal data processing policy, from the root of the site (router.tsx, specs/privacy-policy). */
export const PRIVACY_PATH = 'privacy';

/** Element ids the header and the bottom bar link to. */
export const ANCHORS = {
  prices: 'prices',
  reviews: 'reviews',
  visit: 'visit',
  addresses: 'where',
  contacts: 'contacts',
  book: 'book',
} as const;
