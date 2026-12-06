import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Button } from './Button';
import { Field } from './Field';
import { LcdLoader, LcdLogo } from './LcdLogo';
import { LOADER_DELAY_MS, useDelayed } from './useDelayed';

describe('useDelayed', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('stays false for short waiting', () => {
    const { result, rerender } = renderHook(({ active }) => useDelayed(active), {
      initialProps: { active: true },
    });
    act(() => vi.advanceTimersByTime(LOADER_DELAY_MS - 50));
    expect(result.current).toBe(false);
    rerender({ active: false });
    act(() => vi.advanceTimersByTime(LOADER_DELAY_MS));
    expect(result.current).toBe(false);
  });

  it('turns true after the delay and false right after waiting ends', () => {
    const { result, rerender } = renderHook(({ active }) => useDelayed(active), {
      initialProps: { active: true },
    });
    act(() => vi.advanceTimersByTime(LOADER_DELAY_MS));
    expect(result.current).toBe(true);
    rerender({ active: false });
    expect(result.current).toBe(false);
  });
});

describe('Button', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    cleanup();
  });

  it('is disabled while busy and shows the logo only after the delay', () => {
    const { container } = render(<Button busy>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toHaveProperty('disabled', true);
    expect(container.querySelector('.lcd')).toBeNull();
    act(() => vi.advanceTimersByTime(LOADER_DELAY_MS));
    expect(container.querySelector('.lcd--animate')).not.toBeNull();
  });
});

describe('Field', () => {
  afterEach(cleanup);

  it('links the label and shows the error next to the input', () => {
    render(<Field label="Phone" error="Wrong number" />);
    const input = screen.getByLabelText('Phone');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole('alert').textContent).toBe('Wrong number');
    expect(input.getAttribute('aria-describedby')).toBe(screen.getByRole('alert').id);
  });
});

describe('LcdLogo', () => {
  afterEach(cleanup);

  it('animates only when asked', () => {
    const { container, rerender } = render(<LcdLogo />);
    expect(container.querySelector('.lcd--animate')).toBeNull();
    rerender(<LcdLogo play="loop" />);
    expect(container.querySelector('.lcd--animate')).not.toBeNull();
  });

  it('loader has a status role and text', () => {
    render(<LcdLoader text="Wait" />);
    expect(screen.getByRole('status').textContent).toContain('Wait');
  });

  it('the loader stays flat: no gloss filters on the blinking letters', () => {
    const { container } = render(<LcdLoader />);
    expect(container.querySelector('filter, [filter], [mask]')).toBeNull();
  });

  it('two gloss emblems on one page use their own masks and filters', () => {
    const { container } = render(
      <>
        <LcdLogo play="hover" />
        <LcdLogo />
      </>,
    );
    const ids = [...container.querySelectorAll('[id]')].map((el) => el.id);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    const refs = [...container.querySelectorAll('[mask], [filter]')].map((el) =>
      (el.getAttribute('mask') ?? el.getAttribute('filter'))!.replace(/^url\(#(.*)\)$/, '$1'),
    );
    for (const ref of refs) expect(ids).toContain(ref);
    expect(container.querySelectorAll('.gloss--hover')).toHaveLength(1);
  });
});
