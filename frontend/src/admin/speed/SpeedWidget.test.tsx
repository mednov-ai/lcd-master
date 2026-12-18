import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../api/client';
import { ToastProvider } from '../../ui/Toast';
import { SpeedWidget } from './SpeedPage';

function answer(data: unknown) {
  return Promise.resolve({ data, response: new Response(null, { status: 200 }) });
}

const WEEK = {
  period: 'WEEK',
  total: 3,
  normMinutes: 5,
  medianSeconds: null,
  inNormShare: null,
  staff: [],
  slow: [],
};

async function show(speed: object) {
  vi.spyOn(api, 'GET').mockImplementation((() => answer(speed)) as unknown as typeof api.GET);
  await act(async () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <SpeedWidget />
        </ToastProvider>
      </MemoryRouter>,
    );
  });
}

describe('SpeedWidget', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('stays hidden while the week has no median', async () => {
    await show(WEEK);
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('shows the week once there is a median', async () => {
    await show({ ...WEEK, medianSeconds: 120, inNormShare: 1 });
    expect(screen.getByRole('link')).not.toBeNull();
  });
});
