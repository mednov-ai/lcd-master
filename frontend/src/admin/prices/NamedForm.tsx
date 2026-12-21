import { useId, useState, type FormEvent } from 'react';
import type { Submit } from '../../api/hooks';
import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import { Field, TextArea } from '../../ui/Field';
import { Check } from './common';

/** Fields shared by brands, models and services; [aliases] is the model's search names as typed. */
export interface NamedValues {
  name: string;
  sort: string;
  visible: boolean;
  aliases: string;
  /** A service's "What happened?" button on the site; empty means none. */
  symptom: string;
  /** A service's "one of" group: on the site only one service of a group can be ticked; empty means none. */
  choiceGroup: string;
}

/** ServiceInput.symptom: a button caption, not a sentence. */
const SYMPTOM_MAX = 24;
/** ServiceInput.choiceGroup. */
const CHOICE_GROUP_MAX = 24;

export const EMPTY_NAMED: NamedValues = {
  name: '',
  sort: '0',
  visible: true,
  aliases: '',
  symptom: '',
  choiceGroup: '',
};

interface Props {
  initial: NamedValues;
  /** Label of the name field: "Brand", "Model", "Service". */
  nameLabel: string;
  submitLabel: string;
  withAliases?: boolean;
  withSymptom?: boolean;
  /** Services: "one of" groups that already exist, offered as suggestions. */
  choiceGroups?: string[];
  submit: Submit;
  onSave: (values: NamedValues) => void;
  onCancel?: () => void;
  onDelete?: () => void;
}

interface ServiceFieldsProps {
  values: NamedValues;
  /** "One of" groups that already exist, offered as suggestions. */
  groups: string[];
  errors: Submit['fieldErrors'];
  onChange: (patch: Partial<NamedValues>) => void;
}

/** What only a service has: its symptom and its "one of" group. */
function ServiceFields({ values, groups, errors, onChange }: ServiceFieldsProps) {
  const listId = useId();
  return (
    <>
      <Field
        className="adm-symptom"
        label={t('admin.prices.symptom')}
        hint={t('admin.prices.symptomHint')}
        value={values.symptom}
        maxLength={SYMPTOM_MAX}
        autoComplete="off"
        onChange={(e) => onChange({ symptom: e.target.value })}
        error={errors.symptom}
      />
      <Field
        className="adm-symptom"
        label={t('admin.prices.choiceGroup')}
        hint={t('admin.prices.choiceGroupHint')}
        value={values.choiceGroup}
        maxLength={CHOICE_GROUP_MAX}
        autoComplete="off"
        list={listId}
        onChange={(e) => onChange({ choiceGroup: e.target.value })}
        error={errors.choiceGroup}
      />
      <datalist id={listId}>
        {groups.map((group) => (
          <option key={group} value={group} />
        ))}
      </datalist>
    </>
  );
}

/** Name, order on the site, visibility, (for a model) search names and (for a service) its symptom. */
export function NamedForm(props: Props) {
  const { initial, nameLabel, submitLabel, withAliases, withSymptom, choiceGroups = [], submit } = props;
  const { onSave, onCancel, onDelete } = props;
  const [values, setValues] = useState(initial);
  const errors = submit.fieldErrors;

  function change(patch: Partial<NamedValues>) {
    setValues((current) => ({ ...current, ...patch }));
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    onSave(values);
  }

  return (
    <form className="adm-form adm-named" onSubmit={onSubmit}>
      <div className="adm-row">
        <Field
          label={nameLabel}
          value={values.name}
          autoComplete="off"
          onChange={(e) => change({ name: e.target.value })}
          error={errors.name}
          required
        />
        <Field
          className="adm-sort"
          label={t('admin.prices.sort')}
          hint={t('admin.prices.sortHint')}
          type="number"
          inputMode="numeric"
          value={values.sort}
          onChange={(e) => change({ sort: e.target.value })}
          error={errors.sort}
        />
        {withSymptom && (
          <ServiceFields values={values} groups={choiceGroups} errors={errors} onChange={change} />
        )}
      </div>
      {withAliases && (
        <TextArea
          label={t('admin.prices.aliases')}
          hint={t('admin.prices.aliasesHint')}
          rows={2}
          value={values.aliases}
          onChange={(e) => change({ aliases: e.target.value })}
          error={errors.aliases}
        />
      )}
      <Check
        label={t('admin.prices.visible')}
        checked={values.visible}
        onChange={(visible) => change({ visible })}
      />
      {submit.stale && <p className="adm-note">{t('error.stale')}</p>}
      <div className="adm-actions">
        <Button type="submit" busy={submit.busy}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            {t('admin.prices.cancel')}
          </Button>
        )}
        {onDelete && (
          <Button variant="ghost" busy={submit.busy} onClick={onDelete}>
            {t('admin.prices.delete')}
          </Button>
        )}
      </div>
    </form>
  );
}

/** Sort typed in the form; an empty or broken number counts as 0. */
export function sortOf(values: NamedValues): number {
  const n = Number.parseInt(values.sort, 10);
  return Number.isFinite(n) ? n : 0;
}
