import { t } from '../i18n';
import { ANCHORS, POINTS } from './contacts';
import kiosk from './img/kiosk-900.webp';
import master from './img/master-900.webp';
import workshopWide from './img/shop18-1536.webp';
import workshop from './img/shop18-900.webp';
import { pointText } from './RepairPoint';
import { revealRef } from './reveal';

/** "Repairs and diagnostics · by the Pyaterochka": the note only where the point has one. */
const withNote = (offer: string, note: string) => (note ? `${offer} · ${note}` : offer);

/** Both points on steel: devices are taken in at both, repaired at 18; the workshop, the master and the kiosk shown whole. */
export function PointsBlock() {
  return (
    <section className="visit" id={ANCHORS.visit} ref={revealRef}>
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
                <dd>{pointText(point.org, 'address')}</dd>
                <dd>{withNote(pointText(point.org, 'offer'), pointText(point.org, 'note'))}</dd>
              </div>
            ))}
          </dl>
          <a className="link link--light" href={`#${ANCHORS.addresses}`}>
            {t('site.visit.route')}
          </a>
        </div>
        <div className="visit__photos">
          <figure className="photo photo--wide">
            <img
              src={workshopWide}
              srcSet={`${workshop} 900w, ${workshopWide} 1536w`}
              sizes="(max-width: 1020px) 100vw, 680px"
              alt={t('site.visit.workshopAlt')}
              loading="lazy"
              width={1536}
              height={864}
            />
            <figcaption>{t('site.visit.workshopCaption')}</figcaption>
          </figure>
          <figure className="photo">
            <img src={master} alt={t('site.visit.masterAlt')} loading="lazy" width={900} height={675} />
            <figcaption>{t('site.visit.masterCaption')}</figcaption>
          </figure>
          <figure className="photo">
            <img src={kiosk} alt={t('site.visit.kioskAlt')} loading="lazy" width={900} height={507} />
            <figcaption>{t('site.visit.kioskCaption')}</figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
