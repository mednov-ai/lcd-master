import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../api/client';
import { t, type MessageKey } from '../../i18n';
import { ToastProvider } from '../../ui/Toast';
import type { RequestView } from '../orders/model';
import { RequestCard } from './RequestCard';

function answer(data: unknown, status = 200) {
  return Promise.resolve({ data, response: new Response(null, { status }) });
}

const BASE: RequestView = {
  id: 'r1',
  phone: '+79161234567',
  name: 'Anna',
  modelName: 'iPhone 13',
  items: [],
  totalRub: 0,
  totalFrom: false,
  status: 'NEW',
  source: 'SITE',
  createdAt: '2026-12-11T09:00:00Z',
  version: 2,
} as unknown as RequestView;

async function show(request: Partial<RequestView>, onChanged = vi.fn()) {
  await act(async () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <ul>
            <RequestCard request={{ ...BASE, ...request }} onChanged={onChanged} />
          </ul>
        </ToastProvider>
      </MemoryRouter>,
    );
  });
  return onChanged;
}

const button = (key: MessageKey) => screen.queryByRole('button', { name: t(key) });

describe('RequestCard', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('offers the steps of a new request, nothing to reopen', async () => {
    await show({});
    expect(button('admin.requests.take')).not.toBeNull();
    expect(button('admin.requests.visit')).not.toBeNull();
    expect(button('admin.requests.cancel')).not.toBeNull();
    expect(button('admin.requests.reopen')).toBeNull();
  });

  it('takes a request with its version', async () => {
    const post = vi.spyOn(api, 'POST').mockImplementation((() => answer(BASE)) as unknown as typeof api.POST);
    const changed = await show({});
    await act(async () => {
      fireEvent.click(button('admin.requests.take')!);
    });
    expect(post).toHaveBeenCalledWith(
      '/api/v1/admin/requests/{id}/take',
      expect.objectContaining({ params: { path: { id: 'r1' } }, body: { version: 2 } }),
    );
    expect(changed).toHaveBeenCalled();
  });

  it('shows the visit and a no-show mark when the time has passed', async () => {
    await show({
      status: 'WAITING',
      visitAt: '2026-01-01T09:00:00Z',
      visitPointName: 'Sovkhoznaya 18',
      takenByName: 'Olga',
    });
    expect(screen.getByText(/Sovkhoznaya 18/).textContent).toContain('Olga');
    expect(screen.getByText(t('admin.requests.noShow'))).not.toBeNull();
    expect(button('admin.requests.moveVisit')).not.toBeNull();
    expect(button('admin.requests.take')).toBeNull();
  });

  it('a refused request shows the reason and can be reopened only', async () => {
    await show({ status: 'CANCELLED', cancelReason: 'OTHER', cancelComment: 'moved away' });
    expect(screen.getByText(`${t('admin.requests.reasons.OTHER')}: moved away`)).not.toBeNull();
    expect(button('admin.requests.reopen')).not.toBeNull();
    expect(button('admin.requests.makeOrder')).toBeNull();
    expect(button('admin.requests.cancel')).toBeNull();
  });

  it('sends a refusal with the reason and the comment', async () => {
    const post = vi.spyOn(api, 'POST').mockImplementation((() => answer(BASE)) as unknown as typeof api.POST);
    await show({ status: 'IN_PROGRESS' });
    await act(async () => {
      fireEvent.click(button('admin.requests.cancel')!);
    });
    fireEvent.change(screen.getByRole('combobox', { name: t('admin.requests.reason') }), {
      target: { value: 'TOO_EXPENSIVE' },
    });
    fireEvent.change(screen.getByLabelText(t('admin.requests.comment')), {
      target: { value: ' found cheaper ' },
    });
    await act(async () => {
      fireEvent.click(button('admin.requests.refuse')!);
    });
    expect(post).toHaveBeenCalledWith(
      '/api/v1/admin/requests/{id}/cancel',
      expect.objectContaining({ body: { version: 2, reason: 'TOO_EXPENSIVE', comment: 'found cheaper' } }),
    );
  });

  it('on a phone shows the main step and More, the rest under More', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    try {
      await show({});
      expect(button('admin.requests.makeOrder')).not.toBeNull();
      expect(button('admin.requests.take')).toBeNull();
      expect(button('admin.requests.history')).toBeNull();
      fireEvent.click(button('admin.requests.more')!);
      expect(button('admin.requests.take')).not.toBeNull();
      expect(button('admin.requests.visit')).not.toBeNull();
      expect(button('admin.requests.cancel')).not.toBeNull();
      expect(button('admin.requests.history')).not.toBeNull();
      expect(screen.getByRole('combobox')).not.toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
