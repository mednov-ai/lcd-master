import { Link } from 'react-router';
import { t, type MessageKey } from '../../../i18n';
import { modelPath } from '../catalogApi';
import { cellText, isBad, isChanged, type Drafts, type GridCell, type GridModel } from './gridModel';
import type { VisibleGroup } from './gridFilter';
import { gridKeyDown } from './gridKeys';
import { useMoreRight, useStickyHead } from './gridScroll';

interface CellProps {
  model: GridModel;
  cell: GridCell;
  serviceName: string;
  row: number;
  col: number;
  drafts: Drafts;
  canEdit: boolean;
  onEdit: (model: GridModel, cell: GridCell, text: string) => void;
}

function PriceCellView({ model, cell, serviceName, row, col, drafts, canEdit, onEdit }: CellProps) {
  const changed = isChanged(drafts, model.id, cell);
  const bad = isBad(drafts, model.id, cell);
  const classes = ['adm-grid__cell', changed && 'is-changed', bad && 'is-bad'];
  const className = classes.filter(Boolean).join(' ');
  const text = cellText(drafts, model.id, cell);
  if (!canEdit) {
    return <td className={className}>{text}</td>;
  }
  return (
    <td className={className}>
      <input
        className="adm-grid__input"
        aria-label={`${model.name}, ${serviceName}`}
        aria-invalid={bad ? true : undefined}
        autoComplete="off"
        data-row={row}
        data-col={col}
        data-model={model.id}
        value={text}
        onChange={(e) => onEdit(model, cell, e.target.value)}
        onFocus={(e) => e.target.select()}
      />
    </td>
  );
}

interface Props {
  /** The device type with only the models and services the filter leaves. */
  shown: VisibleGroup;
  drafts: Drafts;
  canEdit: boolean;
  /** Title over the table: shown only when the brand has models of several device types. */
  titled: boolean;
  onEdit: (model: GridModel, cell: GridCell, text: string) => void;
}

/** One device type of the brand: models in rows, services in columns, prices typed right in the cells. */
export function GridTable({ shown, drafts, canEdit, titled, onEdit }: Props) {
  const { group, models, cols } = shown;
  const title = t(`admin.prices.grid.types.${group.deviceType}` as MessageKey);
  const { ref: scrollRef, more } = useMoreRight();
  const tableRef = useStickyHead();
  return (
    <div className="adm-grid">
      {titled && <h3 className="adm-h3">{title}</h3>}
      <div className={more ? 'adm-grid__frame has-more' : 'adm-grid__frame'}>
        <div className="adm-grid__scroll" ref={scrollRef}>
          <table
            ref={tableRef}
            className="adm-grid__table"
            aria-label={title}
            onKeyDown={(e) => gridKeyDown(e, models.length, cols.length)}
          >
            <thead>
              <tr>
                <th scope="col" className="adm-grid__model">
                  {t('admin.prices.grid.model')}
                </th>
                {cols.map((col) => (
                  <th key={group.services[col].id} scope="col">
                    {group.services[col].name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {models.map((model, row) => (
                <tr key={model.id}>
                  <th scope="row" className="adm-grid__model">
                    <Link to={modelPath(model.id)}>{model.name}</Link>
                    {!model.visible && <span className="adm-grid__hidden">{t('admin.prices.hidden')}</span>}
                  </th>
                  {cols.map((col, index) => (
                    <PriceCellView
                      key={model.cells[col].serviceId}
                      model={model}
                      cell={model.cells[col]}
                      serviceName={group.services[col].name}
                      row={row}
                      col={index}
                      drafts={drafts}
                      canEdit={canEdit}
                      onEdit={onEdit}
                    />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
