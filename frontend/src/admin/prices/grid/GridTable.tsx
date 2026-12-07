import { Link } from 'react-router';
import { t, type MessageKey } from '../../../i18n';
import { modelPath } from '../catalogApi';
import {
  cellText,
  isBad,
  isChanged,
  type Drafts,
  type GridCell,
  type GridModel,
  type PriceGridGroup,
} from './gridModel';
import { gridKeyDown } from './gridKeys';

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
        inputMode="numeric"
        autoComplete="off"
        data-row={row}
        data-col={col}
        value={text}
        onChange={(e) => onEdit(model, cell, e.target.value)}
        onFocus={(e) => e.target.select()}
      />
    </td>
  );
}

interface Props {
  group: PriceGridGroup;
  drafts: Drafts;
  canEdit: boolean;
  /** Title over the table: shown only when the brand has models of several device types. */
  titled: boolean;
  onEdit: (model: GridModel, cell: GridCell, text: string) => void;
}

/** One device type of the brand: models in rows, services in columns, prices typed right in the cells. */
export function GridTable({ group, drafts, canEdit, titled, onEdit }: Props) {
  const title = t(`admin.prices.grid.types.${group.deviceType}` as MessageKey);
  const rows = group.models.length;
  const cols = group.services.length;
  return (
    <div className="adm-grid">
      {titled && <h3 className="adm-h3">{title}</h3>}
      <div className="adm-grid__scroll">
        <table className="adm-grid__table" aria-label={title} onKeyDown={(e) => gridKeyDown(e, rows, cols)}>
          <thead>
            <tr>
              <th scope="col" className="adm-grid__model">
                {t('admin.prices.grid.model')}
              </th>
              {group.services.map((service) => (
                <th key={service.id} scope="col">
                  {service.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {group.models.map((model, row) => (
              <tr key={model.id}>
                <th scope="row" className="adm-grid__model">
                  <Link to={modelPath(model.id)}>{model.name}</Link>
                  {!model.visible && <span className="adm-grid__hidden">{t('admin.prices.hidden')}</span>}
                </th>
                {model.cells.map((cell, col) => (
                  <PriceCellView
                    key={cell.serviceId}
                    model={model}
                    cell={cell}
                    serviceName={group.services[col].name}
                    row={row}
                    col={col}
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
  );
}
