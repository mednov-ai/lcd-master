import { t } from '../i18n';
import gearWide from './img/gear-1536.webp';
import gear from './img/gear-900.webp';
import { revealRef } from './reveal';

/** One wide photo of the workshop equipment with one line that names what is in the frame. */
export function GearStrip() {
  return (
    <figure className="gear wrap" ref={revealRef}>
      <img
        src={gearWide}
        srcSet={`${gear} 900w, ${gearWide} 1536w`}
        sizes="(max-width: 1240px) 100vw, 1200px"
        alt={t('site.gear.alt')}
        loading="lazy"
        width={1536}
        height={1152}
      />
      <figcaption>{t('site.gear.caption')}</figcaption>
    </figure>
  );
}
