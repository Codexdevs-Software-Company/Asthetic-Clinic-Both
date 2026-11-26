// Stock photography from Unsplash (https://unsplash.com/license — free for commercial use, no
// permission needed; credit appreciated). Each entry links to its source page for verification.
// Run `npm run photos` to download them into src/assets/photos/ and serve them from your own host.
export const unsplash = {
  doctor: { id: 'photo-1758691462651-611d730c5272', by: 'Vitaly Gariev', page: 'https://unsplash.com/photos/_zbqco3m7dA', alt: 'Female doctor with stethoscope at her desk in a clinic office', pos: '50% 30%' },
  reception: { id: 'photo-1758448500688-3ababa93fd67', by: 'Aalo Lens', page: 'https://unsplash.com/photos/pt0nGH-NvoA', alt: 'Modern reception with marble desk, wood panelling and plants', pos: '50% 50%' },
  treatmentRoom: { id: 'photo-1570172619644-dfd03ed5d881', by: 'Rosa Rafael', page: 'https://unsplash.com/photos/Pe9IXUuC6QU', alt: 'Client relaxing during a facial treatment', pos: '50% 50%' },
  hydrafacial: { id: 'photo-1761718210089-ba3bb5ccb54f', by: 'kimia kazemi', page: 'https://unsplash.com/photos/RbIcMsh0NSk', alt: 'Client receiving a professional facial treatment' },
  acne: { id: 'photo-1761718209835-c8586b7dcac0', by: 'kimia kazemi', page: 'https://unsplash.com/photos/Xxs9WvkUPLo', alt: 'Treatment mask applied to the face with a brush' },
  peel: { id: 'photo-1713085085470-fba013d67e65', by: 'Look Studio', page: 'https://unsplash.com/photos/HtXyytr9304', alt: 'Chemical peel being applied during a cosmetology treatment' },
  skincare: { id: 'photo-1552693673-1bf958298935', by: 'karelys Ruiz', page: 'https://unsplash.com/photos/PqyzuzFiQfY', alt: 'Client receiving a facial skincare treatment' },
  cleanse: { id: 'photo-1761718209708-9ab9ba1c7252', by: 'kimia kazemi', page: 'https://unsplash.com/photos/J6Hg_YH2tFk', alt: 'Cleansing foam applied during a facial treatment' },
  massage: { id: 'photo-1643684391140-c5056cfd3436', by: 'Dominique Rivas', page: 'https://unsplash.com/photos/rWwuf8yKw4Y', alt: 'Facial massage during a rejuvenation treatment' },
  botox: { id: 'photo-1746708810803-722593e53772', by: 'Mina Rad', page: 'https://unsplash.com/photos/qehqLHZ9toc', alt: 'Botox injection being administered with gloved hands' },
  filler: { id: 'photo-1785861084191-3600dfc2a6d6', by: 'Sum Sum', page: 'https://unsplash.com/photos/35IcCEwNTqc', alt: 'Cosmetic filler injection to the chin' },
  laser: { id: 'photo-1700760933574-9f0f4ea9aa3b', by: 'Farhad Ibrahimzade', page: 'https://unsplash.com/photos/szpFxaqS658', alt: 'Laser hair removal device used on the leg' },
  consult: { id: 'photo-1758691462863-9e1b8a863140', by: 'Vitaly Gariev', page: 'https://unsplash.com/photos/MJmsLpeHPfg', alt: 'Doctor in consultation with a patient' },
};

// Which photo illustrates each treatment (see data.js slugs)
export const treatmentPhoto = {
  'acne-scars': 'acne', 'chemical-peels': 'peel', hydrafacial: 'hydrafacial', 'microneedling-prp': 'skincare',
  pigmentation: 'cleanse', rejuvenation: 'massage', botox: 'botox', fillers: 'filler', 'laser-hair-removal': 'laser',
  'laser-pigmentation': 'laser', 'prp-hair': 'consult', 'stretch-marks': 'consult', 'skin-tags': 'consult',
};

/** Responsive Unsplash URL set. Unsplash resizes and serves WebP/AVIF automatically (auto=format). */
export function unsplashSrc(id, w = 1200) {
  const base = `https://images.unsplash.com/${id}?auto=format&fit=crop&q=78`;
  return { src: `${base}&w=${w}`, srcSet: [480, 800, 1200, 1600].map((x) => `${base}&w=${x} ${x}w`).join(', ') };
}
