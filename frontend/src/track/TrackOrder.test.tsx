import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { t } from '../i18n';
import { formatDay, formatRub, warrantyEnd } from './format';
import { TrackOrder, type TrackView } from './TrackOrder';

const base: TrackView = {
  number: 'Z-FOX-07',
  createdAt: '2026-12-01T10:00:00Z',
  deviceName: 'Apple iPhone 13',
  status: 'IN_REPAIR',
  statusChangedAt: '2026-12-02T10:00:00Z',
  history: [
    { status: 'ACCEPTED', at: '2026-12-01T10:00:00Z' },
    { status: 'IN_REPAIR', at: '2026-12-02T10:00:00Z' },
  ],
  preliminaryRub: 5000,
  preliminaryFrom: false,
  agreedRub: 7500,
};

describe('TrackOrder', () => {
  afterEach(cleanup);

  it('shows the status in plain words, the agreed sum and the history newest first', () => {
    const { container } = render(<TrackOrder order={base} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(t('track.status.IN_REPAIR'));
    expect(container.textContent).toContain(t('track.agreed'));
    expect(container.textContent).toContain(formatRub(7500));
    const steps = [...container.querySelectorAll('.trk-step__name')].map((n) => n.textContent);
    expect(steps).toEqual([t('track.status.IN_REPAIR'), t('track.status.ACCEPTED')]);
    expect(container.querySelector('.trk-pickup')).toBeNull();
  });

  it('shows where to pick up a ready order and the Telegram button when there is a link', () => {
    const ready: TrackView = {
      ...base,
      status: 'READY',
      pickup: { name: 'Point 18', address: 'Khimki', phone: '+79636564312' },
    };
    render(<TrackOrder order={ready} telegramLink="https://t.me/bot?startapp=code" />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(t('track.status.READY'));
    expect(screen.getByRole('link', { name: new RegExp(t('track.call')) }).getAttribute('href')).toBe(
      'tel:+79636564312',
    );
    expect(screen.getByRole('link', { name: t('track.telegram') }).getAttribute('href')).toContain(
      'startapp=code',
    );
  });

  it('shows the warranty end after issue and no due date', () => {
    const issued: TrackView = {
      ...base,
      status: 'ISSUED',
      dueAt: '2026-12-03T10:00:00Z',
      issuedAt: '2026-12-04T10:00:00Z',
      warrantyDays: 90,
    };
    const { container } = render(<TrackOrder order={issued} />);
    expect(container.textContent).toContain(t('track.warranty'));
    expect(container.textContent).toContain(formatDay(warrantyEnd('2026-12-04T10:00:00Z', 90)));
    expect(container.textContent).not.toContain(t('track.due'));
  });
});
