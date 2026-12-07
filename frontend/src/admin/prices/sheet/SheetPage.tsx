import { useId, useState } from 'react';
import { useSubmit } from '../../../api/hooks';
import { t } from '../../../i18n';
import { Button } from '../../../ui/Button';
import { useToast } from '../../../ui/Toast';
import { Check, PricesFrame, useCanEdit } from '../common';
import { applySheet, checkSheet, downloadSheet, isEmptyReport, type SheetReport } from './sheetApi';
import { SheetReportView } from './SheetReportView';
import './sheet.css';

interface Checked {
  file: File;
  report: SheetReport;
}

interface ApplyProps {
  checked: Checked;
  busy: boolean;
  stale: boolean;
  onApply: () => void;
  onRecheck: () => void;
}

/** "Apply" is open only for a file without errors; removed prices need a tick first. */
function ApplyBar({ checked, busy, stale, onApply, onRecheck }: ApplyProps) {
  const [confirmed, setConfirmed] = useState(false);
  const { report } = checked;
  if (stale) {
    return (
      <div className="adm-note adm-note--alert" role="alert">
        <span>{t('admin.prices.sheet.staleText')}</span>
        <Button variant="dark" busy={busy} onClick={onRecheck}>
          {t('admin.prices.sheet.recheck')}
        </Button>
      </div>
    );
  }
  if (report.errors.length > 0) return null;
  if (isEmptyReport(report)) return <p className="adm-note">{t('admin.prices.sheet.nothing')}</p>;
  const needsTick = report.cleared.length > 0;
  return (
    <div className="adm-sheet__apply">
      {needsTick && (
        <>
          <p className="muted adm-small">{t('admin.prices.sheet.clearedHint')}</p>
          <Check label={t('admin.prices.sheet.confirmCleared')} checked={confirmed} onChange={setConfirmed} />
        </>
      )}
      <div className="adm-row">
        <Button busy={busy} disabled={needsTick && !confirmed} onClick={onApply}>
          {t('admin.prices.sheet.apply')}
        </Button>
      </div>
    </div>
  );
}

/**
 * The price list as an .xlsx file (specs/price-sheet): download, edit in Excel or Google Sheets,
 * upload, read what changes, apply. Administrators only.
 */
export function SheetPage() {
  const canEdit = useCanEdit();
  const { showMessage } = useToast();
  const fileId = useId();
  const loading = useSubmit();
  const applying = useSubmit();
  const [checked, setChecked] = useState<Checked>();
  // A new key empties the file input after "Apply".
  const [inputKey, setInputKey] = useState(0);

  async function check(file: File) {
    applying.clearErrors();
    setChecked(undefined);
    const report = await loading.run(() => checkSheet(file));
    if (report) setChecked({ file, report });
  }

  async function apply() {
    if (!checked) return;
    const done = await applying.run(() => applySheet(checked.file, checked.report.revision));
    if (!done) return;
    setChecked(undefined);
    setInputKey((key) => key + 1);
    showMessage(t('admin.prices.sheet.applied'));
  }

  if (!canEdit) return <PricesFrame>{null}</PricesFrame>;
  return (
    <PricesFrame>
      <div className="adm-sheet">
        <p className="adm-sheet__intro">{t('admin.prices.sheet.intro')}</p>
        <p className="muted adm-small">{t('admin.prices.sheet.rules')}</p>
        <div className="adm-row">
          <Button variant="dark" busy={loading.busy && !checked} onClick={() => loading.run(downloadSheet)}>
            {t('admin.prices.sheet.download')}
          </Button>
          <div className="field">
            <label className="field__label" htmlFor={fileId}>
              {t('admin.prices.sheet.file')}
            </label>
            <input
              key={inputKey}
              id={fileId}
              className="field__input adm-sheet__file"
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void check(file);
              }}
            />
          </div>
        </div>
        {checked && (
          <>
            <SheetReportView report={checked.report} />
            <ApplyBar
              key={checked.report.revision + checked.file.name + checked.file.lastModified}
              checked={checked}
              busy={applying.busy || loading.busy}
              stale={applying.stale}
              onApply={apply}
              onRecheck={() => check(checked.file)}
            />
          </>
        )}
      </div>
    </PricesFrame>
  );
}
