import { t, type MessageKey } from '../../i18n';

export interface Pill<T extends string> {
  value: T;
  label: string;
  count?: number;
}

interface Props<T extends string> {
  label: MessageKey;
  pills: Pill<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** Quick filters as a row of pills with numbers (specs/admin-mobile); scrolls sideways on a narrow screen. */
export function Pills<T extends string>({ label, pills, value, onChange }: Props<T>) {
  return (
    <div className="adm-pills" role="group" aria-label={t(label)}>
      {pills.map((pill) => (
        <button
          key={pill.value}
          type="button"
          className="adm-pill"
          aria-pressed={pill.value === value}
          onClick={() => onChange(pill.value)}
        >
          {pill.label}
          {pill.count !== undefined && <span className="adm-pill__count">{pill.count}</span>}
        </button>
      ))}
    </div>
  );
}
