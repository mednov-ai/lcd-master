import { useState } from 'react';
import { Link } from 'react-router';
import { api, unwrap } from '../../api/client';
import { useSubmit } from '../../api/hooks';
import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import { useToast } from '../../ui/Toast';
import { modelPath, parseAliases, type ModelView } from './catalogApi';
import { HiddenChip, useCanEdit } from './common';
import { EMPTY_NAMED, NamedForm, sortOf, type NamedValues } from './NamedForm';

function bodyOf(brandId: string, values: NamedValues, version?: number) {
  return {
    brandId,
    name: values.name,
    sort: sortOf(values),
    visible: values.visible,
    aliases: parseAliases(values.aliases),
    version,
  };
}

const valuesOf = (model: ModelView): NamedValues => ({
  name: model.name,
  sort: String(model.sort),
  visible: model.visible,
  aliases: model.aliases.join(', '),
  symptom: '',
  choiceGroup: '',
});

function ModelRow({ model, onChanged }: { model: ModelView; onChanged: () => void }) {
  const canEdit = useCanEdit();
  const { showMessage } = useToast();
  const submit = useSubmit();
  const [editing, setEditing] = useState(false);

  async function save(values: NamedValues) {
    const path = { params: { path: { id: model.id } } };
    const body = bodyOf(model.brandId, values, model.version);
    const saved = await submit.run(() => unwrap(api.PUT('/api/v1/admin/models/{id}', { ...path, body })));
    if (!saved) return;
    showMessage(t('admin.prices.saved'));
    setEditing(false);
    onChanged();
  }

  return (
    <li className="adm-list__row">
      <span className="adm-list__main">
        <Link to={modelPath(model.id)}>{model.name}</Link>
      </span>
      <span className="adm-list__side">
        <HiddenChip hidden={!model.visible} />
        <Link
          className="btn btn--ghost cut"
          to={modelPath(model.id)}
          aria-label={`${t('admin.prices.openPrices')}: ${model.name}`}
        >
          {t('admin.prices.openPrices')}
        </Link>
        {canEdit && !editing && (
          <Button
            variant="ghost"
            aria-label={`${t('admin.prices.edit')}: ${model.name}`}
            onClick={() => setEditing(true)}
          >
            {t('admin.prices.edit')}
          </Button>
        )}
      </span>
      {model.aliases.length > 0 && <span className="adm-list__sub">{model.aliases.join(', ')}</span>}
      {editing && (
        <div className="adm-list__sub">
          <NamedForm
            initial={valuesOf(model)}
            nameLabel={t('admin.prices.name')}
            submitLabel={t('admin.prices.save')}
            withAliases
            submit={submit}
            onSave={(values) => void save(values)}
            onCancel={() => setEditing(false)}
          />
        </div>
      )}
    </li>
  );
}

interface Props {
  brandId: string;
  models: ModelView[];
  onChanged: () => void;
}

/** Models of one brand; "Prices" (or the name) opens the model's prices and repair times. */
export function ModelList({ brandId, models, onChanged }: Props) {
  const canEdit = useCanEdit();
  const { showMessage } = useToast();
  const submit = useSubmit();
  const [formKey, setFormKey] = useState(0);

  async function create(values: NamedValues) {
    const body = bodyOf(brandId, values);
    const created = await submit.run(() => unwrap(api.POST('/api/v1/admin/models', { body })));
    if (!created) return;
    showMessage(t('admin.prices.created'));
    setFormKey((n) => n + 1);
    onChanged();
  }

  return (
    <>
      <ul className="adm-list">
        {models.map((model) => (
          <ModelRow key={`${model.id}-${model.version}`} model={model} onChanged={onChanged} />
        ))}
      </ul>
      {canEdit && (
        <details className="adm-adder" key={brandId}>
          <summary className="btn btn--ghost cut">{t('admin.prices.addModel')}</summary>
          <NamedForm
            key={formKey}
            initial={EMPTY_NAMED}
            nameLabel={t('admin.prices.name')}
            submitLabel={t('admin.prices.addModel')}
            withAliases
            submit={submit}
            onSave={(values) => void create(values)}
          />
        </details>
      )}
    </>
  );
}
