// Image resolution order for every slot:
//   1. the clinic's own photo in src/assets/photos/  (e.g. doctor-portrait.jpg)
//   2. a downloaded stock photo                      (src/assets/photos/stock-doctor.jpg, via `npm run photos`)
//   3. the stock photo served from Unsplash's CDN
//   4. if that fails to load, the drawn dummy illustration
import { unsplash, unsplashSrc, treatmentPhoto } from './photos.js';

const files = import.meta.glob('./assets/photos/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' });
const local = Object.fromEntries(Object.entries(files).map(([p, url]) => [p.split('/').pop().replace(/\.[^.]+$/, ''), url]));
const dummy = (n) => new URL(`./assets/img/${n}.svg`, import.meta.url).href;

/** { src, srcSet?, alt, pos, fallback, kind: 'clinic' | 'stock' | 'dummy' } */
function photo(slot, stockKey, dummyName) {
  const s = stockKey && unsplash[stockKey];
  const fallback = dummy(dummyName);
  if (local[slot]) return { src: local[slot], alt: s?.alt || '', pos: s?.pos, fallback, kind: 'clinic' };
  if (s && local[`stock-${stockKey}`]) return { src: local[`stock-${stockKey}`], alt: s.alt, pos: s.pos, fallback, kind: 'stock' };
  if (s) return { ...unsplashSrc(s.id), alt: s.alt, pos: s.pos, fallback, kind: 'stock' };
  return { src: fallback, alt: '', fallback, kind: 'dummy' };
}

export const images = {
  doctorPortrait: photo('doctor-portrait', 'doctor', 'doctor-portrait'),
  doctorClinic: photo('doctor-clinic', 'doctor', 'doctor-clinic'),
  clinicRoom: photo('clinic-room', 'reception', 'clinic-room'),
  clinicReception: photo('clinic-reception', 'treatmentRoom', 'clinic-reception'),
  treatment: (slug, stillKey = 'serum') => photo(`treatment-${slug}`, treatmentPhoto[slug], `still-${stillKey}`),
  styleSample: photo('style-sample', 'hydrafacial', 'still-facial'),
  // Before/after: only the clinic's own consented photos are ever shown as results.
  // Until both files exist, a neutral placeholder is used (no stock or simulated results).
  skin: Object.fromEntries(['acne', 'pigment', 'hair', 'scar', 'peel', 'prp'].map((k) => {
    const real = local[`before-${k}`] && local[`after-${k}`];
    return [k, real
      ? { before: local[`before-${k}`], after: local[`after-${k}`], isReal: true }
      : { before: dummy('ba-placeholder-before'), after: dummy('ba-placeholder-after'), isReal: false }];
  })),
};
