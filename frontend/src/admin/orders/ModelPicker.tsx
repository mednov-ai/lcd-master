import { useId, useMemo, useState } from 'react';
import { t } from '../../i18n';
import { searchModels, type SearchModel } from '../../search/search';
import { Field } from '../../ui/Field';
import type { CatalogView } from './model';

export interface Device {
  /** Catalog model, or null when the device is typed by hand. */
  model: SearchModel | null;
  text: string;
}

interface Props {
  catalog: CatalogView | undefined;
  value: Device;
  onChange: (device: Device) => void;
  error?: string;
}

/** Model from the catalog by the site search, or any device name typed by hand. */
export function ModelPicker({ catalog, value, onChange, error }: Props) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const found = useMemo(() => {
    if (!catalog || value.model) return [];
    return searchModels(value.text, catalog.models, catalog.brands);
  }, [catalog, value]);

  function pick(model: SearchModel) {
    onChange({ model, text: model.name });
    setOpen(false);
  }

  const hint = value.model ? t('admin.order.fromCatalog') : t('admin.order.deviceHint');
  return (
    <div className="adm-picker">
      <Field
        label={t('admin.order.device')}
        hint={hint}
        value={value.text}
        autoComplete="off"
        role="combobox"
        aria-expanded={open && found.length > 0}
        aria-controls={listId}
        onChange={(e) => {
          onChange({ model: null, text: e.target.value });
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
        }}
        error={error}
      />
      {open && found.length > 0 && (
        <ul className="adm-suggest" id={listId} role="listbox">
          {found.map((model) => (
            <li key={model.id} role="option" aria-selected={false}>
              <button type="button" onClick={() => pick(model)}>
                {model.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
