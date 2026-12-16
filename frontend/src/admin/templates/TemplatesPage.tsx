import { useCallback, useRef, useState, type FormEvent } from 'react';
import { api, unwrap } from '../../api/client';
import { useQuery, useSubmit } from '../../api/hooks';
import { t } from '../../i18n';
import { formatDayTime } from '../../track/format';
import { Button } from '../../ui/Button';
import { TextArea } from '../../ui/Field';
import { LcdLoader } from '../../ui/LcdLogo';
import { useToast } from '../../ui/Toast';
import { forgetContactData, type TemplateKind, type TemplateView } from '../contact/contactData';
import { fromRussian, toRussian, TOKENS, type Token } from '../contact/template';

/** The request first, then the order templates in the order of the repair. */
const ORDER: TemplateKind[] = ['REQUEST', 'ORDER_READY', 'ORDER_APPROVAL', 'ORDER_PART'];

function sorted(templates: TemplateView[]): TemplateView[] {
  return [...templates].sort((x, y) => ORDER.indexOf(x.kind) - ORDER.indexOf(y.kind));
}

function TemplateForm({ template, onSaved }: { template: TemplateView; onSaved: () => void }) {
  const submit = useSubmit();
  const { showMessage } = useToast();
  const [body, setBody] = useState(() => toRussian(template.body));
  const area = useRef<HTMLTextAreaElement>(null);

  function insert(token: Token) {
    const word = `{${t(`admin.templates.tokens.${token}`)}}`;
    const field = area.current;
    const at = field?.selectionStart ?? body.length;
    const end = field?.selectionEnd ?? at;
    setBody(body.slice(0, at) + word + body.slice(end));
    field?.focus();
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const call = api.PUT('/api/v1/admin/message-templates/{kind}', {
      params: { path: { kind: template.kind } },
      body: { body: fromRussian(body), version: template.version },
    });
    const saved = await submit.run(() => unwrap(call));
    if (!saved) return;
    forgetContactData();
    showMessage(t('admin.templates.saved'));
    onSaved();
  }

  return (
    <form className="adm-form adm-form--wide" onSubmit={onSubmit}>
      <h2 className="adm-h2">{t(`admin.templates.kinds.${template.kind}`)}</h2>
      <TextArea
        ref={area}
        label={t('admin.contact.text')}
        value={body}
        rows={4}
        onChange={(e) => setBody(e.target.value)}
        error={submit.fieldErrors.body}
        required
      />
      <div className="adm-tokens" aria-label={t('admin.templates.insert')}>
        <span className="muted">{t('admin.templates.insert')}</span>
        {TOKENS.map((token) => (
          <button key={token} type="button" className="adm-token cut" onClick={() => insert(token)}>
            {t(`admin.templates.tokens.${token}`)}
          </button>
        ))}
      </div>
      <div className="adm-row">
        <Button type="submit" busy={submit.busy}>
          {t('admin.templates.save')}
        </Button>
        {template.updatedByName && template.updatedAt && (
          <span className="muted">
            {t('admin.templates.updated', {
              name: template.updatedByName,
              date: formatDayTime(template.updatedAt),
            })}
          </span>
        )}
      </div>
      {submit.stale && <p className="muted">{t('error.stale')}</p>}
    </form>
  );
}

/** Texts the employees send to customers (specs/client-contact): the administrator edits them here. */
export function TemplatesPage() {
  const load = useCallback(
    (signal: AbortSignal) => unwrap(api.GET('/api/v1/admin/message-templates', { signal })),
    [],
  );
  const query = useQuery(load);
  return (
    <section className="adm-page">
      <h1 className="disp adm-title">{t('admin.templates.title')}</h1>
      <p className="muted">{t('admin.templates.hint')}</p>
      {query.showLoader && <LcdLoader />}
      {sorted(query.data ?? []).map((template) => (
        <TemplateForm
          key={`${template.kind}-${template.version}`}
          template={template}
          onSaved={query.reload}
        />
      ))}
    </section>
  );
}
