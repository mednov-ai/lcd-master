import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../api/client';
import { t } from '../../i18n';
import { ToastProvider } from '../../ui/Toast';
import { StaffPage } from './StaffPage';

function answer(data: unknown) {
  return Promise.resolve({ data, response: new Response(null, { status: 200 }) });
}

const member = (id: string, name: string) => ({
  id,
  username: name.toLowerCase(),
  name,
  roles: ['SELLER'],
  enabled: true,
  mustChangePassword: false,
  version: 0,
});

function serve() {
  vi.spyOn(api, 'GET').mockImplementation(((path: string) =>
    answer(
      path === '/api/v1/admin/telegram/staff'
        ? { accountIds: ['a1'] }
        : [member('a1', 'Olga'), member('a2', 'Ivan')],
    )) as unknown as typeof api.GET);
  return vi
    .spyOn(api, 'DELETE')
    .mockImplementation((() => answer(undefined)) as unknown as typeof api.DELETE);
}

async function show() {
  await act(async () => {
    render(
      <ToastProvider>
        <StaffPage />
      </ToastProvider>,
    );
  });
}

const row = (name: string) => screen.getByText(name).closest('li')!;

describe('StaffPage and Telegram', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('marks only the employees with a linked Telegram', async () => {
    serve();
    await show();
    expect(row('Olga').textContent).toContain(t('admin.staff.telegram'));
    expect(row('Ivan').textContent).not.toContain(t('admin.staff.telegram'));
  });

  it('the administrator unlinks the Telegram of an employee', async () => {
    const remove = serve();
    await show();
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: t('admin.staff.edit') })[0]);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: t('admin.staff.unlinkTelegram') }));
    });
    expect(remove).toHaveBeenCalledWith(
      '/api/v1/admin/telegram/staff/{accountId}',
      expect.objectContaining({ params: { path: { accountId: 'a1' } } }),
    );
  });
});
