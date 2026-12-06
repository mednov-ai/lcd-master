/** Both points and the phones (AGENTS.md "What we know"); titles and notes are in ru.json site.points. */
export interface Point {
  /** Organization id on Yandex Maps: reviews and ratings come by it. */
  org: '7858604854' | '160362000865';
  lon: number;
  lat: number;
  route: string;
}

export const POINTS: Point[] = [
  { org: '7858604854', lon: 37.482117, lat: 55.900786, route: 'https://yandex.ru/maps/-/CHVZuT6U' },
  { org: '160362000865', lon: 37.48067, lat: 55.89728, route: 'https://yandex.ru/maps/-/CHVZuP~2' },
];

export const PHONES = ['+79636564312', '+79686102010', '+79253586689'];

export const MAIN_PHONE = PHONES[0];

/** Element ids the header and the bottom bar link to. */
export const ANCHORS = {
  prices: 'prices',
  reviews: 'reviews',
  addresses: 'where',
  contacts: 'contacts',
  book: 'book',
} as const;
