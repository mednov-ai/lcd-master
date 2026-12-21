import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../i18n';
import { ToastProvider } from '../../ui/Toast';
import { ContactButtons } from './ContactButtons';

/** The buttons alone, to see which one is filled. */
function showFilled(preferred: 'PHONE' | 'WHATSAPP' | 'TELEGRAM' | null, lead: boolean) {
  render(
    <ToastProvider>
      <ContactButtons
        phone="+79636564312"
        preferred={preferred}
        lead={lead}
        message={() => 'Hello'}
        send={() => Promise.resolve({})}
        onSent={() => {}}
      />
    </ToastProvider>,
  );
  const all = [...screen.getAllByRole('link'), ...screen.getAllByRole('button')];
  return all.filter((el) => !el.className.includes('btn--ghost')).map((el) => el.textContent);
}

function show(send = vi.fn((): Promise<unknown> => Promise.resolve({})), onSent = vi.fn()) {
  render(
    <ToastProvider>
      <ContactButtons
        phone="+79636564312"
        preferred="TELEGRAM"
        message={() => 'Hello, Alex!'}
        send={send}
        onSent={onSent}
      />
    </ToastProvider>,
  );
  return { send, onSent };
}

const channel = (name: 'PHONE' | 'WHATSAPP' | 'TELEGRAM') => t(`admin.contact.channels.${name}`);

describe('ContactButtons', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('a call is a tel: link and reports the contact at once', async () => {
    const { send, onSent } = show();
    const call = screen.getByRole('link', { name: t('admin.contact.call') });
    expect(call.getAttribute('href')).toBe('tel:+79636564312');
    await act(async () => {
      fireEvent.click(call);
    });
    expect(send).toHaveBeenCalledWith('PHONE');
    expect(onSent).toHaveBeenCalled();
  });

  it('marks the preferred way', () => {
    show();
    expect(screen.getByRole('button', { name: channel('TELEGRAM') }).className).not.toContain('btn--ghost');
    expect(screen.getByRole('button', { name: channel('WHATSAPP') }).className).toContain('btn--ghost');
  });

  it('a new request without a preferred way has the call filled, and only it', () => {
    expect(showFilled(null, true)).toEqual([t('admin.contact.call')]);
  });

  it('a new request with a preferred way has that way filled, and only it', () => {
    expect(showFilled('WHATSAPP', true)).toEqual([channel('WHATSAPP')]);
  });

  it('a taken request is as before: the preferred way or nothing', () => {
    expect(showFilled(null, false)).toEqual([]);
    cleanup();
    expect(showFilled('TELEGRAM', false)).toEqual([channel('TELEGRAM')]);
  });

  it('a messenger reports the contact before the window, then copies the text in the tap of the link', async () => {
    const order: string[] = [];
    const writeText = vi.fn(() => {
      order.push('copy');
      return Promise.resolve();
    });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const send = vi.fn(() => {
      order.push('send');
      return new Promise(() => {});
    });
    show(send);
    fireEvent.click(screen.getByRole('button', { name: channel('WHATSAPP') }));
    const open = screen.getByRole('link', {
      name: t('admin.contact.open', { channel: channel('WHATSAPP') }),
    });
    expect(open.getAttribute('href')).toBe('https://wa.me/79636564312?text=Hello%2C%20Alex!');
    fireEvent.change(screen.getByLabelText(t('admin.contact.text')), { target: { value: 'Hi' } });
    fireEvent.click(open);
    expect(writeText).toHaveBeenCalledWith('Hi');
    expect(order).toEqual(['send', 'copy']);
  });

  it('a failed copy shows the error at the bottom, the messenger still opens', async () => {
    const writeText = vi.fn(() => Promise.reject(new Error('denied')));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    show();
    fireEvent.click(screen.getByRole('button', { name: channel('TELEGRAM') }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: t('admin.contact.copyOnly') }));
    });
    expect(screen.getByRole('alert').textContent).toContain(t('admin.contact.copyFailed'));
  });
});
