// Treatment, FAQ and content data. All medical wording is a template:
// the doctor must review and approve it before the site goes live.

export const categories = [
  { id: 'skin', name: 'Skin', icon: 'drop', blurb: 'Clearer, smoother, brighter skin' },
  { id: 'injectables', name: 'Injectables', icon: 'syringe', blurb: 'Subtle, natural-looking refinement' },
  { id: 'laser', name: 'Laser', icon: 'beam', blurb: 'Hair removal and even skin tone' },
  { id: 'hair', name: 'Hair', icon: 'leaf', blurb: 'Support for thinning hair' },
  { id: 'body', name: 'Body', icon: 'body', blurb: 'Skin care beyond the face' },
];

export const concerns = ['Acne', 'Acne scars', 'Pigmentation', 'Fine lines', 'Dull skin', 'Unwanted hair', 'Hair loss', 'Stretch marks'];

const t = (o) => ({ consultFirst: true, price: null, ...o });

export const treatments = [
  t({ slug: 'acne-scars', image: 'serum', category: 'skin', name: 'Acne & Acne Scar Treatment', benefit: 'Calms active breakouts and softens the look of scarring.', duration: 45, sessions: '4–6, about 4 weeks apart', downtime: '1–3 days of mild redness', results: 'Gradual improvement over several sessions', concerns: ['Acne', 'Acne scars'] }),
  t({ slug: 'chemical-peels', image: 'peel', category: 'skin', name: 'Chemical Peels', benefit: 'Refreshes texture and evens tone with controlled exfoliation.', duration: 45, sessions: '3–6, 2–4 weeks apart', downtime: '2–5 days of light flaking', results: 'Smoother, brighter skin after 1–2 sessions', concerns: ['Pigmentation', 'Dull skin', 'Acne'] }),
  t({ slug: 'hydrafacial', image: 'facial', category: 'skin', name: 'HydraFacial & Deep Cleansing', benefit: 'Cleanses, exfoliates and hydrates in one gentle session.', duration: 60, sessions: 'Monthly, or before an event', downtime: 'None', results: 'Fresh, hydrated skin the same day', concerns: ['Dull skin'], consultFirst: false }),
  t({ slug: 'microneedling-prp', image: 'serum', category: 'skin', name: 'Microneedling & PRP for Skin', benefit: 'Encourages natural collagen for firmer, smoother skin.', duration: 60, sessions: '3–4, 4–6 weeks apart', downtime: '1–3 days of redness', results: 'Builds over 2–3 months', concerns: ['Acne scars', 'Fine lines'] }),
  t({ slug: 'pigmentation', image: 'serum', category: 'skin', name: 'Skin Brightening & Pigmentation Care', benefit: 'A tailored plan for uneven tone, melasma and dark spots.', duration: 45, sessions: 'Plan set after consultation', downtime: 'Minimal', results: 'Gradual; sun protection is essential', concerns: ['Pigmentation', 'Dull skin'] }),
  t({ slug: 'rejuvenation', image: 'peel', category: 'skin', name: 'Anti-Aging & Skin Rejuvenation', benefit: 'Combined treatments for radiance and elasticity.', duration: 45, sessions: 'Personalised plan', downtime: 'Depends on the plan', results: 'Natural, gradual change', concerns: ['Fine lines', 'Dull skin'] }),
  t({ slug: 'botox', image: 'syringe', category: 'injectables', name: 'Botox for Fine Lines', benefit: 'Softens expression lines while keeping natural movement.', duration: 30, sessions: 'Usually every 3–6 months', downtime: 'None to minimal', results: 'Visible in 7–14 days', concerns: ['Fine lines'] }),
  t({ slug: 'fillers', image: 'syringe', category: 'injectables', name: 'Dermal & Lip Fillers', benefit: 'Restores volume and balance with a light hand.', duration: 45, sessions: 'Single session; reviewed after 2 weeks', downtime: '1–3 days of possible swelling', results: 'Immediate, settling over 2 weeks', concerns: ['Fine lines'] }),
  t({ slug: 'laser-hair-removal', image: 'laser', category: 'laser', name: 'Laser Hair Removal', benefit: 'Long-term reduction of unwanted hair.', duration: 45, sessions: '6–8, 4–6 weeks apart', downtime: 'None; mild redness for a few hours', results: 'Reduction builds with each session', concerns: ['Unwanted hair'] }),
  t({ slug: 'laser-pigmentation', image: 'laser', category: 'laser', name: 'Laser for Pigmentation & Tone', benefit: 'Targets spots and uneven tone with precise light.', duration: 45, sessions: '3–5, about 4 weeks apart', downtime: '1–5 days depending on settings', results: 'Gradual clearing', concerns: ['Pigmentation'] }),
  t({ slug: 'prp-hair', image: 'hair', category: 'hair', name: 'Hair Loss Consultation & PRP', benefit: 'Assessment and PRP to support thinning hair.', duration: 60, sessions: '3–4, monthly, then maintenance', downtime: 'Mild tenderness for a day', results: 'Assessed after 3–4 months', concerns: ['Hair loss'] }),
  t({ slug: 'stretch-marks', image: 'body', category: 'body', name: 'Stretch Mark & Body Skin', benefit: 'Improves the texture and tone of body skin.', duration: 45, sessions: '4–6, 4 weeks apart', downtime: '1–2 days of redness', results: 'Softer appearance over time', concerns: ['Stretch marks'] }),
  t({ slug: 'skin-tags', image: 'consult', category: 'body', name: 'Mole, Wart & Skin Tag Removal', benefit: 'Assessed and removed after a medical check.', duration: 30, sessions: 'Usually one', downtime: 'Small scab for 5–7 days', results: 'Healing over 1–2 weeks', concerns: [] }),
];

export const consultations = [
  { slug: 'consultation', name: 'First Consultation', duration: 30, note: 'Recommended for all new patients' },
  { slug: 'follow-up', name: 'Follow-up / Review Visit', duration: 20, note: 'For existing patients' },
  { slug: 'video', name: 'Video Consultation', duration: 20, note: 'Online, from home', video: true },
];

export const bookable = [...consultations, ...treatments];
export const findBookable = (slug) => bookable.find((b) => b.slug === slug);

export const trust = [
  { icon: 'shield', title: 'Registered doctor', text: 'Every treatment is assessed and performed by Dr. Mujahid.' },
  { icon: 'spark', title: 'Modern equipment', text: 'Clinically recognised devices and approved products.' },
  { icon: 'plan', title: 'Personal plans', text: 'A plan built around your skin, goals and budget.' },
  { icon: 'clean', title: 'Hygiene & safety', text: 'Sterile protocols and single-use consumables.' },
];

export const faqs = [
  { q: 'Do I need a consultation before treatment?', a: 'For most procedures, yes. A first consultation lets the doctor assess your skin, discuss options honestly and confirm that a treatment is suitable and safe for you.' },
  { q: 'Do treatments hurt?', a: 'Most treatments cause little discomfort. Numbing cream or cooling is used where appropriate, and the doctor explains what to expect before you start.' },
  { q: 'How many sessions will I need?', a: 'It depends on the treatment and your skin. Typical ranges are shown on each treatment page; your exact plan is agreed at your consultation.' },
  { q: 'Is there any downtime?', a: 'Many treatments have little or none. Some cause short-term redness or flaking. Downtime is listed on every treatment page so you can plan around events.' },
  { q: 'How much do treatments cost?', a: 'Prices depend on the area treated and the number of sessions. You receive a clear quote after your consultation, with no hidden charges.' },
  { q: 'Can I reschedule or cancel online?', a: 'Yes. Sign in to My appointments to cancel, or ask for a new time, up to 12 hours before your appointment. The clinic confirms the new time and you see the update straight away. After that, please call the clinic.' },
];

// Sample content. Replace with real, consented reviews before launch.
export const reviews = [
  { name: 'A. K.', treatment: 'HydraFacial', text: 'Sample review — replace with a real patient review shared with permission.', rating: 5 },
  { name: 'S. M.', treatment: 'Acne scar treatment', text: 'Sample review — replace with a real patient review shared with permission.', rating: 5 },
  { name: 'H. R.', treatment: 'PRP hair', text: 'Sample review — replace with a real patient review shared with permission.', rating: 5 },
];

export const results = [
  { treatment: 'Acne & Acne Scar Treatment', sessions: '5 sessions · 6 months', skin: 'acne' },
  { treatment: 'Skin Brightening & Pigmentation', sessions: '4 sessions · 4 months', skin: 'pigment' },
  { treatment: 'Laser Hair Removal', sessions: '6 sessions · 8 months', skin: 'hair' },
  { treatment: 'Microneedling & PRP', sessions: '3 sessions · 4 months', skin: 'scar' },
  { treatment: 'Chemical Peels', sessions: '4 sessions · 3 months', skin: 'peel' },
  { treatment: 'Hair Loss & PRP', sessions: '4 sessions · 5 months', skin: 'prp' },
];

export const packages = [
  { name: 'Consultation', price: 'Rs [0,000]', items: ['30-minute assessment with the doctor', 'Skin analysis and personal plan', 'Adjusted against your first treatment'] },
  { name: 'Glow Programme', price: 'From Rs [00,000]', items: ['3 HydraFacial sessions', 'Home-care routine', 'Ideal 6 weeks before an event'], featured: true },
  { name: 'Bridal Skin Plan', price: 'Custom', items: ['Starts 3–4 months before the wedding', 'Combined treatments', 'Final glow session the week before'] },
];
