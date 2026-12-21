import { useState, type ReactNode } from 'react';
import { useSubmit } from '../../api/hooks';
import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import { useToast } from '../../ui/Toast';
import { HiddenChip, useCanEdit } from './common';
import { EMPTY_NAMED, NamedForm, sortOf, type NamedValues } from './NamedForm';

/** A brand or a service as the admin API returns it. */
export interface NamedItem {
  id: string;
  name: string;
  sort: number;
  visible: boolean;
  symptom?: string | null;
  choiceGroup?: string | null;
  version: number;
}

export interface NamedBody {
  name: string;
  sort: number;
  visible: boolean;
  symptom?: string;
  choiceGroup?: string;
  version?: number;
}

export interface NamedApi {
  create: (body: NamedBody) => Promise<unknown>;
  update: (id: string, body: NamedBody) => Promise<unknown>;
  remove: (id: string) => Promise<unknown>;
}

/** The symptom and the "one of" group go only to services: brands have none. */
const bodyOf = (values: NamedValues, withSymptom: boolean): NamedBody => ({
  name: values.name,
  sort: sortOf(values),
  visible: values.visible,
  ...(withSymptom ? { symptom: values.symptom, choiceGroup: values.choiceGroup } : {}),
});

const valuesOf = (item: NamedItem): NamedValues => ({
  name: item.name,
  sort: String(item.sort),
  visible: item.visible,
  aliases: '',
  symptom: item.symptom ?? '',
  choiceGroup: item.choiceGroup ?? '',
});

/** "One of" groups the services already have, each once, in the order of services. */
function groupsOf(items: NamedItem[]): string[] {
  const out: string[] = [];
  for (const item of items) {
    if (item.choiceGroup && !out.includes(item.choiceGroup)) out.push(item.choiceGroup);
  }
  return out;
}

interface RowProps {
  item: NamedItem;
  nameLabel: string;
  calls: NamedApi;
  /** What the row shows: a plain name or a link that selects the item. */
  main: ReactNode;
  withSymptom: boolean;
  /** Existing "one of" groups for the form of a service; undefined for brands. */
  choiceGroups: string[] | undefined;
  onChanged: () => void;
}

function NamedRow({ item, nameLabel, calls, main, withSymptom, choiceGroups, onChanged }: RowProps) {
  const canEdit = useCanEdit();
  const { showMessage } = useToast();
  const submit = useSubmit();
  const [editing, setEditing] = useState(false);

  async function save(values: NamedValues) {
    const saved = await submit.run(() =>
      calls.update(item.id, { ...bodyOf(values, withSymptom), version: item.version }),
    );
    if (saved === undefined) return;
    showMessage(t('admin.prices.saved'));
    setEditing(false);
    onChanged();
  }

  async function remove() {
    const done = await submit.run(async () => {
      await calls.remove(item.id);
      return true;
    });
    if (!done) return;
    showMessage(t('admin.prices.deleted'));
    onChanged();
  }

  return (
    <li className="adm-list__row">
      <span className="adm-list__main">{main}</span>
      <span className="adm-list__side">
        {withSymptom && item.symptom && <span className="adm-chip">{item.symptom}</span>}
        {withSymptom && item.choiceGroup && (
          <span className="adm-chip">{t('admin.prices.choiceGroupChip', { group: item.choiceGroup })}</span>
        )}
        <HiddenChip hidden={!item.visible} />
        {canEdit && !editing && (
          <Button
            variant="ghost"
            aria-label={`${t('admin.prices.edit')}: ${item.name}`}
            onClick={() => setEditing(true)}
          >
            {t('admin.prices.edit')}
          </Button>
        )}
      </span>
      {editing && (
        <div className="adm-list__sub">
          <NamedForm
            initial={valuesOf(item)}
            nameLabel={nameLabel}
            withSymptom={withSymptom}
            choiceGroups={choiceGroups}
            submitLabel={t('admin.prices.save')}
            submit={submit}
            onSave={(values) => void save(values)}
            onCancel={() => setEditing(false)}
            onDelete={() => void remove()}
          />
        </div>
      )}
    </li>
  );
}

interface ListProps {
  items: NamedItem[];
  nameLabel: string;
  addLabel: string;
  calls: NamedApi;
  renderMain?: (item: NamedItem) => ReactNode;
  /** Services: the form has a symptom field and the row shows it. */
  withSymptom?: boolean;
  onChanged: () => void;
}

/** Rows with inline editing and, for an administrator, the form that adds one more. */
export function NamedList(props: ListProps) {
  const { items, nameLabel, addLabel, calls, renderMain, withSymptom = false, onChanged } = props;
  const canEdit = useCanEdit();
  const { showMessage } = useToast();
  const submit = useSubmit();
  const choiceGroups = withSymptom ? groupsOf(items) : undefined;
  // A new key empties the add form after a save.
  const [formKey, setFormKey] = useState(0);

  async function create(values: NamedValues) {
    const created = await submit.run(() => calls.create(bodyOf(values, withSymptom)));
    if (created === undefined) return;
    showMessage(t('admin.prices.created'));
    setFormKey((n) => n + 1);
    onChanged();
  }

  return (
    <>
      <ul className="adm-list">
        {items.map((item) => (
          <NamedRow
            key={`${item.id}-${item.version}`}
            item={item}
            nameLabel={nameLabel}
            calls={calls}
            main={renderMain ? renderMain(item) : item.name}
            withSymptom={withSymptom}
            choiceGroups={choiceGroups}
            onChanged={onChanged}
          />
        ))}
      </ul>
      {canEdit && (
        <details className="adm-adder">
          <summary className="btn btn--ghost cut">{addLabel}</summary>
          <NamedForm
            key={formKey}
            initial={EMPTY_NAMED}
            nameLabel={nameLabel}
            withSymptom={withSymptom}
            choiceGroups={choiceGroups}
            submitLabel={addLabel}
            submit={submit}
            onSave={(values) => void create(values)}
          />
        </details>
      )}
    </>
  );
}
