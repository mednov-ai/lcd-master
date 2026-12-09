import { t } from '../i18n';
import { ANCHORS, POINTS } from './contacts';
import kiosk from './img/kiosk-900.webp';
import { pointText } from './RepairPoint';

/** Both points on steel: devices are taken in at both, repaired at 18; the kiosk photo and the master stub. */
export function PointsBlock() {
  return (
    <section className="visit" id={ANCHORS.visit}>
      <div className="wrap visit__grid">
        <div className="visit__text">
          <p className="eyebrow eyebrow--light">{t('site.visit.eyebrow')}</p>
          <h2 className="h2">
            {t('site.visit.titleA')}
            <br />
            {t('site.visit.titleB')}
          </h2>
          <dl className="points">
            {POINTS.map((point) => (
              <div key={point.org}>
                <dt>{pointText(point.org, 'title')}</dt>
                <dd>
                  {pointText(point.org, 'offer')} · {pointText(point.org, 'note')}
                </dd>
              </div>
            ))}
          </dl>
          <a className="link link--light" href={`#${ANCHORS.addresses}`}>
            {t('site.visit.route')}
          </a>
        </div>
        <figure className="photo photo--tall photo--img">
          <img src={kiosk} alt={t('site.visit.kioskAlt')} loading="lazy" width={900} height={506} />
          <figcaption>{t('site.visit.kioskCaption')}</figcaption>
        </figure>
        {/* An honest stub until the client sends a photo of a master at work (AGENTS.md). */}
        <figure className="photo photo--stub">
          <span>{t('site.visit.master')}</span>
          <figcaption>{t('site.visit.masterTodo')}</figcaption>
        </figure>
      </div>
    </section>
  );
}
