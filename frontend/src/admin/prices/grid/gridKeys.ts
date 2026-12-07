import type { KeyboardEvent } from 'react';

export interface Spot {
  row: number;
  col: number;
}

/** Where the caret is in the text of the cell, so left and right move it inside the text first. */
export interface Caret {
  atStart: boolean;
  atEnd: boolean;
}

/**
 * The cell a key leads to, as in a spreadsheet: Enter goes down (with Shift up), the up and down arrows
 * always move, left and right leave the cell only from the edge of its text. Tab is the browser's own.
 */
export function nextSpot(
  key: string,
  shift: boolean,
  at: Spot,
  caret: Caret,
  rows: number,
  cols: number,
): Spot | null {
  let { row, col } = at;
  if (key === 'Enter') row += shift ? -1 : 1;
  else if (key === 'ArrowDown') row += 1;
  else if (key === 'ArrowUp') row -= 1;
  else if (key === 'ArrowLeft' && caret.atStart) col -= 1;
  else if (key === 'ArrowRight' && caret.atEnd) col += 1;
  else return null;
  if (row < 0 || row >= rows || col < 0 || col >= cols) return null;
  return { row, col };
}

function caretOf(input: HTMLInputElement): Caret {
  const start = input.selectionStart ?? 0;
  const end = input.selectionEnd ?? 0;
  const all = start === 0 && end === input.value.length;
  return { atStart: all || (start === 0 && end === 0), atEnd: all || start === input.value.length };
}

function spotOf(input: HTMLInputElement): Spot {
  return { row: Number(input.dataset.row), col: Number(input.dataset.col) };
}

/** Keyboard of one price table: cells are inputs with data-row and data-col. */
export function gridKeyDown(event: KeyboardEvent<HTMLTableElement>, rows: number, cols: number) {
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || input.dataset.row === undefined) return;
  const spot = nextSpot(event.key, event.shiftKey, spotOf(input), caretOf(input), rows, cols);
  if (!spot) return;
  const table = event.currentTarget;
  const target = table.querySelector<HTMLInputElement>(
    `input[data-row="${spot.row}"][data-col="${spot.col}"]`,
  );
  if (!target) return;
  event.preventDefault();
  target.focus();
  target.select();
}
