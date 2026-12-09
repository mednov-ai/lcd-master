import { api, unwrap } from '../../api/client';
import { useQuery } from '../../api/hooks';
import { t } from '../../i18n';
import { LcdLoader } from '../../ui/LcdLogo';
import { loadServices } from './catalogApi';
import { PricesFrame } from './common';
import { NamedList, type NamedApi } from './NamedList';

const serviceCalls: NamedApi = {
  create: (body) => unwrap(api.POST('/api/v1/admin/services', { body })),
  update: (id, body) => unwrap(api.PUT('/api/v1/admin/services/{id}', { params: { path: { id } }, body })),
  remove: (id) => unwrap(api.DELETE('/api/v1/admin/services/{id}', { params: { path: { id } } })),
};

/** Repair services of phones: their order is the order of rows in the prices of every model. */
export function ServicesPage() {
  const services = useQuery(loadServices);
  return (
    <PricesFrame>
      <h2 className="disp adm-h2">{t('admin.prices.servicesTitle')}</h2>
      {services.showLoader && <LcdLoader />}
      <NamedList
        items={services.data ?? []}
        nameLabel={t('admin.prices.name')}
        addLabel={t('admin.prices.addService')}
        calls={serviceCalls}
        withSymptom
        onChanged={services.reload}
      />
      <p className="muted adm-small">{t('admin.prices.serviceHint')}</p>
    </PricesFrame>
  );
}
