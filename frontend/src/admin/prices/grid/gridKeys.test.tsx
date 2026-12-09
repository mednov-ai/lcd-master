import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import type { VisibleGroup } from './gridFilter';
import { GridTable } from './GridTable';
import { nextSpot } from './gridKeys';
import type { PriceGridGroup } from './gridModel';

const group: PriceGridGroup = {
  deviceType: 'PHONE',
  services: [
    { id: 's1', name: 'Screen' },
    { id: 's2', name: 'Battery' },
  ],
  models: ['A', 'B'].map((name) => ({
    id: name,
    name,
    visible: true,
    cells: [
      { serviceId: 's1', priceRub: 1000, fromPrice: false, version: 1 },
      { serviceId: 's2', priceRub: 2000, fromPrice: false, version: 1 },
    ],
  })),
};

const whole: VisibleGroup = { group, models: group.models, cols: [0, 1] };

function table(shown: VisibleGroup = whole) {
  render(
    <MemoryRouter>
      <GridTable shown={shown} drafts={new Map()} canEdit titled={false} onEdit={() => {}} />
    </MemoryRouter>,
  );
}

afterEach(cleanup);

describe('price grid keyboard', () => {
  const middle = { atStart: false, atEnd: false };
  const edge = { atStart: true, atEnd: true };

  it('moves like a spreadsheet and stops at the edges', () => {
    expect(nextSpot('Enter', false, { row: 0, col: 1 }, middle, 2, 2)).toEqual({ row: 1, col: 1 });
    expect(nextSpot('Enter', true, { row: 1, col: 1 }, middle, 2, 2)).toEqual({ row: 0, col: 1 });
    expect(nextSpot('ArrowDown', false, { row: 1, col: 0 }, middle, 2, 2)).toBeNull();
    expect(nextSpot('ArrowRight', false, { row: 0, col: 0 }, middle, 2, 2)).toBeNull();
    expect(nextSpot('ArrowRight', false, { row: 0, col: 0 }, edge, 2, 2)).toEqual({ row: 0, col: 1 });
    expect(nextSpot('a', false, { row: 0, col: 0 }, edge, 2, 2)).toBeNull();
  });

  it('Enter goes down, an arrow inside the text moves the caret, at its edge the cell', async () => {
    const user = userEvent.setup();
    table();
    const a1 = screen.getByLabelText('A, Screen');
    await user.click(a1);
    await user.keyboard('{Enter}');
    expect(document.activeElement).toBe(screen.getByLabelText('B, Screen'));

    await user.click(a1);
    // The whole value is selected on focus: the right arrow leaves the cell at once.
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(screen.getByLabelText('A, Battery'));

    const b2 = screen.getByLabelText('B, Battery') as HTMLInputElement;
    await user.click(b2);
    b2.setSelectionRange(2, 2);
    await user.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(b2);
    b2.setSelectionRange(0, 0);
    await user.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(screen.getByLabelText('B, Screen'));
  });

  it('moves only over the cells the filter left', async () => {
    const user = userEvent.setup();
    table({ group, models: group.models, cols: [1] });
    expect(screen.queryByLabelText('A, Screen')).toBeNull();
    const a2 = screen.getByLabelText('A, Battery');
    await user.click(a2);
    await user.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(a2);
    await user.keyboard('{Enter}');
    expect(document.activeElement).toBe(screen.getByLabelText('B, Battery'));
  });

  it('shows plain prices without inputs to a seller', () => {
    render(
      <MemoryRouter>
        <GridTable shown={whole} drafts={new Map()} canEdit={false} titled={false} onEdit={() => {}} />
      </MemoryRouter>,
    );
    expect(screen.queryAllByRole('textbox')).toHaveLength(0);
    expect(screen.getAllByText('2000')).toHaveLength(2);
  });
});
