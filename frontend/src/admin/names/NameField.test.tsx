import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NameField } from './NameField';
import sample from './names.fixture.json';

const onSubmit = vi.fn();

function Form() {
  const [name, setName] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(name);
      }}
    >
      <NameField label="Name" value={name} onChange={setName} />
      <input aria-label="Next" />
      <button type="button" onClick={() => setName(sample.prefix)}>
        Fill
      </button>
      <button type="submit">Save</button>
    </form>
  );
}

function setup() {
  render(<Form />);
  return { user: userEvent.setup(), input: screen.getByLabelText<HTMLInputElement>('Name') };
}

describe('NameField', () => {
  afterEach(() => {
    cleanup();
    onSubmit.mockClear();
  });

  it('puts the pressed name in and keeps the focus', async () => {
    const { user, input } = setup();
    await user.type(input, sample.prefix);
    await user.click(screen.getByRole('option', { name: sample.found }));
    expect(input.value).toBe(sample.found);
    expect(document.activeElement).toBe(input);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('picks with the arrows and Enter without sending the form', async () => {
    const { user, input } = setup();
    await user.type(input, sample.keyboard);
    await user.keyboard('{ArrowDown}');
    const option = screen.getByRole('option', { name: sample.keyboardName });
    expect(option.getAttribute('aria-selected')).toBe('true');
    expect(input.getAttribute('aria-activedescendant')).toBe(option.id);
    await user.keyboard('{Enter}');
    expect(input.value).toBe(sample.keyboardName);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('Enter with nothing picked sends what is typed', async () => {
    const { user, input } = setup();
    await user.type(input, `${sample.prefix}{Enter}`);
    expect(onSubmit).toHaveBeenCalledWith(sample.prefix);
  });

  it('Tab leaves the text as it is and closes the list', async () => {
    const { user, input } = setup();
    await user.type(input, sample.prefix);
    await user.keyboard('{ArrowDown}');
    await user.tab();
    expect(input.value).toBe(sample.prefix);
    expect(document.activeElement).toBe(screen.getByLabelText('Next'));
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('Escape closes the list', async () => {
    const { user, input } = setup();
    await user.type(input, sample.prefix);
    expect(screen.getByRole('listbox')).toBeTruthy();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(input.value).toBe(sample.prefix);
  });

  it('a name filled in from outside opens nothing', async () => {
    const { user, input } = setup();
    await user.click(screen.getByRole('button', { name: 'Fill' }));
    expect(input.value).toBe(sample.prefix);
    await user.click(input);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('keeps a name that is not in the list', async () => {
    const { user, input } = setup();
    await user.type(input, `${sample.unknown}{Enter}`);
    expect(onSubmit).toHaveBeenCalledWith(sample.unknown);
  });
});
