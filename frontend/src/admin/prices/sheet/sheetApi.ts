import { api, unwrap } from '../../../api/client';
import type { components } from '../../../api/schema';

export type SheetReport = components['schemas']['SheetReport'];
export type SheetChange = components['schemas']['SheetChange'];
export type SheetApplied = components['schemas']['SheetApplied'];

/** Name of the downloaded file; the server sends the same one. */
export const SHEET_FILE = 'lcd-master-prices.xlsx';

function formOf(file: File): FormData {
  const form = new FormData();
  form.append('file', file);
  return form;
}

/** The whole price list as .xlsx, saved by the browser. */
export async function downloadSheet(): Promise<void> {
  const blob = await unwrap(api.GET('/api/v1/admin/prices/sheet', { parseAs: 'blob' }));
  const url = URL.createObjectURL(blob as unknown as Blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = SHEET_FILE;
  link.click();
  URL.revokeObjectURL(url);
}

/** What the file would change; nothing changes on the server yet. */
export function checkSheet(file: File): Promise<SheetReport> {
  return unwrap(
    api.POST('/api/v1/admin/prices/sheet/check', {
      body: { file: '' },
      bodySerializer: () => formOf(file),
    }),
  );
}

/** Applies the same file; refused as stale when the catalog changed after [revision] was checked. */
export function applySheet(file: File, revision: string): Promise<SheetApplied> {
  return unwrap(
    api.POST('/api/v1/admin/prices/sheet/apply', {
      params: { query: { revision } },
      body: { file: '' },
      bodySerializer: () => formOf(file),
    }),
  );
}

/** Nothing to apply: the file matches the catalog. */
export function isEmptyReport(report: SheetReport): boolean {
  return (
    report.changes.length === 0 &&
    report.cleared.length === 0 &&
    report.newModels.length === 0 &&
    !report.favorites
  );
}
