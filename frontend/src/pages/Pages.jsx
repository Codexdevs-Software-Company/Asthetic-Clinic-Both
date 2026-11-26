import { useMemo, useState } from 'react';
import { Link } from '../router.jsx';
import Icon from '../components/Icon.jsx';
import { Accordion, BeforeAfter, Button, Eyebrow, Photo, SectionHead } from '../components/ui.jsx';
import { CTA, waLink } from '../components/Layout.jsx';
import { categories, concerns, faqs, packages, results, reviews, treatments } from '../data.js';
import { bookingRules, clinic } from '../config.js';
import { TreatmentCard } from './Home.jsx';
import { images } from '../images.js';
import { api } from '../api.js';

function PageHero({ eyebrow, title, text, children }) {
  return (
    <section className="page-hero">
      <div className="container">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="display lg">{title}</h1>
        {text && <p className="lede">{text}</p>}
        {children}
      </div>
    </section>
  );
}

/* ─────────── Treatments ─────────── */
export function Treatments({ initialCat }) {
  const [cat, setCat] = useState(initialCat || 'all');
  const [concern, setConcern] = useState(null);
  const [q, setQ] = useState('');
  const list = useMemo(() => treatments.filter((t) =>
    (cat === 'all' || t.category === cat) &&
    (!concern || t.concerns.includes(concern)) &&
    (!q || (t.name + ' ' + t.benefit).toLowerCase().includes(q.toLowerCase()))), [cat, concern, q]);
  return (
    <>
      <PageHero eyebrow="Treatments" title="Treatments, explained clearly" text="Every treatment starts with a consultation, so your plan is safe, suitable and realistic." />
      <section className="section pt0">
        <div className="container">
          <div className="filters">
            <div className="tabs" role="tablist">
              {[{ id: 'all', name: 'All' }, ...categories].map((c) => (
                <button key={c.id} role="tab" aria-selected={cat === c.id} className={cat === c.id ? 'on' : ''} onClick={() => setCat(c.id)}>{c.name}</button>
              ))}
            </div>
            <label className="search"><Icon name="search" size={18} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search treatments" aria-label="Search treatments" /></label>
          </div>
          <div className="chips">
            <span className="chips-label">Filter by concern</span>
            {concerns.map((c) => <button key={c} className={`chip ${concern === c ? 'on' : ''}`} onClick={() => setConcern(concern === c ? null : c)}>{c}</button>)}
          </div>
          <div className="t-grid three">
            {list.map((t) => <TreatmentCard key={t.slug} t={t} />)}
            <div className="t-card consult-card">
              <div className="t-body">
                <Icon name="user" size={30} />
                <h3>Not sure what you need?</h3>
                <p>Book a 30-minute consultation. The doctor will assess your skin and recommend only what will help.</p>
                <Button to="book-consultation" small>Book a consultation</Button>
              </div>
            </div>
          </div>
          {!list.length && <p className="empty">No treatments match these filters. <button className="u-link" onClick={() => { setCat('all'); setConcern(null); setQ(''); }}>Clear filters</button></p>}
        </div>
      </section>
      <CTA />
    </>
  );
}

/* ─────────── Treatment detail ─────────── */
export function TreatmentDetail({ slug }) {
  const t = treatments.find((x) => x.slug === slug);
  if (!t) return <NotFound />;
  const cat = categories.find((c) => c.id === t.category);
  const related = treatments.filter((x) => x.category === t.category && x.slug !== t.slug).slice(0, 3);
  const facts = [['Session time', `${t.duration} minutes`], ['Sessions', t.sessions], ['Downtime', t.downtime], ['Results', `${t.results}; individual results vary`], ['Consultation first', t.consultFirst ? 'Yes' : 'Recommended']];
  return (
    <>
      <section className="page-hero detail-hero">
        <div className="container split">
          <div>
            <Link to={`treatments-${t.category}`} className="crumb"><Icon name="arrowL" size={16} /> {cat.name} treatments</Link>
            <h1 className="display lg">{t.name}</h1>
            <p className="lede">{t.benefit}</p>
            <div className="hero-actions">
              <Button to={`book-${t.slug}`}>Book this treatment</Button>
              <Button href={waLink(`Hello, I would like to ask about ${t.name}.`)} variant="outline" icon="chat">Ask on WhatsApp</Button>
            </div>
          </div>
          <Photo img={images.treatment(t.slug, t.image)} ratio="5/4" tone="mid" eager />
        </div>
      </section>
      <section className="section pt0">
        <div className="container detail-grid">
          <article className="prose">
            <h2>What it is and who it suits</h2>
            <p>[Plain-language description of {t.name.toLowerCase()}: what it does, which skin types and concerns it suits, and when another option may be better. To be written and approved by {clinic.doctor}.]</p>
            <h2>What happens during your visit</h2>
            <ol className="steps-list">
              <li><b>Consultation and assessment.</b> Your skin and medical history are reviewed and photos are taken with your consent.</li>
              <li><b>Preparation.</b> The area is cleansed; numbing or cooling is applied if needed.</li>
              <li><b>Treatment.</b> {t.duration} minutes in a private treatment room.</li>
              <li><b>Aftercare.</b> You receive written aftercare advice and a follow-up date.</li>
            </ol>
            <h2>Aftercare</h2>
            <p>[Aftercare instructions: sun protection, products to avoid, when to return to exercise and make-up.]</p>
            <h2>Possible side effects and who should not have it</h2>
            <p>[Common, temporary side effects and the situations where this treatment is not advised, such as pregnancy, active infection or certain medications.]</p>
            <div className="notice"><Icon name="shield" size={20} /><p>This page gives general information and does not replace a consultation. Content last reviewed by {clinic.doctor}: [date].</p></div>
          </article>
          <aside className="facts">
            <h3>Quick facts</h3>
            <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
            <p className="small muted">Typical values. Your plan is confirmed at consultation.</p>
            <Button to={`book-${t.slug}`}>Book now</Button>
          </aside>
        </div>
      </section>
      {related.length > 0 && (
        <section className="section tinted">
          <div className="container">
            <SectionHead eyebrow="Related" title="You may also consider" />
            <div className="t-grid three">{related.map((r) => <TreatmentCard key={r.slug} t={r} />)}</div>
          </div>
        </section>
      )}
      <CTA />
    </>
  );
}

/* ─────────── About ─────────── */
export function About() {
  return (
    <>
      <section className="page-hero">
        <div className="container split">
          <div>
            <Eyebrow>About the doctor</Eyebrow>
            <h1 className="display lg">{clinic.doctor}</h1>
            <p className="muted-title">{clinic.doctorTitle}</p>
            <p className="lede">Dr. Mujahid combines medical training with a careful, conservative eye. Patients are seen by the doctor at every visit, from first consultation to aftercare. [Replace with the doctor's own biography.]</p>
            <div className="creds">
              <span><Icon name="shield" size={18} />{clinic.registration}</span>
              {clinic.experienceYears && <span><Icon name="clock" size={18} />{clinic.experienceYears} years of experience</span>}
            </div>
          </div>
          <Photo img={images.doctorPortrait} ratio="4/5" tone="mid" eager />
        </div>
      </section>
      <section className="section pt0">
        <div className="container three-col">
          {[
            ['Qualifications', ['[Medical degree, institution, year]', '[Postgraduate training or diploma]', '[Aesthetic medicine certifications]']],
            ['Approach to care', ['Honest advice, including when not to treat', 'Natural, gradual results', 'Safety and evidence first']],
            ['Memberships', ['[Professional membership — only if held]', '[Training or conference — only if true]', '[Media mention — only if verifiable]']],
          ].map(([h, items]) => (
            <div className="panel" key={h}><h3>{h}</h3><ul className="checklist">{items.map((x) => <li key={x}><Icon name="check" size={18} />{x}</li>)}</ul></div>
          ))}
        </div>
      </section>
      <section className="section tinted">
        <div className="container split">
          <Photo img={images.clinicReception} ratio="5/4" tone="light" />
          <div>
            <SectionHead eyebrow="The clinic" title="Designed for calm and privacy" text={`${clinic.name} is a small, doctor-led clinic in ${clinic.city}. Private rooms, sterile protocols and unhurried appointments.`} />
            <Button to="contact" variant="outline">Visit us</Button>
          </div>
        </div>
      </section>
      <CTA />
    </>
  );
}

/* ─────────── Results ─────────── */
export function Results() {
  return (
    <>
      <PageHero eyebrow="Results gallery" title="Before and after" text="Every photo is shared with the patient's written consent, taken in the same light and angle, with no filters or retouching. Individual results vary." />
      <section className="section pt0">
        <div className="container">
          <div className="ba-grid">{results.map((r) => <BeforeAfter key={r.treatment} caption={r.treatment} sub={r.sessions} before={images.skin[r.skin].before} after={images.skin[r.skin].after} isReal={images.skin[r.skin].isReal} />)}</div>
          <p className="center small muted mt">Before-and-after photos will be added from the clinic's own patients, with written consent, in consistent lighting and angles.</p>
        </div>
      </section>
      <CTA />
    </>
  );
}

/* ─────────── Pricing ─────────── */
export function Pricing() {
  return (
    <>
      <PageHero eyebrow="Pricing & packages" title="Clear pricing, agreed before you begin" text="Final prices depend on the area treated and the number of sessions. You receive a written quote after your consultation." />
      <section className="section pt0">
        <div className="container price-grid">
          {packages.map((p) => (
            <div className={`price ${p.featured ? 'featured' : ''}`} key={p.name}>
              {p.featured && <span className="badge">Most popular</span>}
              <h3>{p.name}</h3>
              <p className="amount">{p.price}</p>
              <ul className="checklist">{p.items.map((x) => <li key={x}><Icon name="check" size={18} />{x}</li>)}</ul>
              <Button to="book" variant={p.featured ? 'light' : 'outline'}>Book</Button>
            </div>
          ))}
        </div>
        <p className="center small muted mt">Prices in brackets are placeholders. Packages, offers and gift vouchers can be managed from the admin panel.</p>
      </section>
      <CTA />
    </>
  );
}

/* ─────────── Reviews ─────────── */
export function Reviews() {
  return (
    <>
      <PageHero eyebrow="Reviews" title="What patients say" text="Reviews are shared with each patient's permission. We never buy or edit reviews." />
      <section className="section pt0">
        <div className="container review-grid">
          {[...reviews, ...reviews].map((r, i) => (
            <figure className="review" key={i}>
              <div className="stars">{Array.from({ length: r.rating }).map((_, j) => <Icon key={j} name="star" size={15} />)}</div>
              <blockquote>{r.text}</blockquote>
              <figcaption><b>{r.name}</b> · {r.treatment}</figcaption>
            </figure>
          ))}
        </div>
        <div className="center mt"><Button href="https://www.google.com/maps" variant="outline">Read our Google reviews</Button></div>
      </section>
      <CTA />
    </>
  );
}

/* ─────────── FAQs ─────────── */
export function Faqs() {
  const more = [
    { q: 'Which payment methods do you accept?', a: 'Cash, card and bank transfer at the clinic. Online deposits will be available soon.' },
    { q: 'Is my information kept private?', a: 'Yes. We collect only what we need to book your visit, store it securely and never share it with advertisers. You can ask us to delete it at any time.' },
    { q: 'Can I bring someone with me?', a: 'Of course. You are welcome to bring a family member or friend to your consultation.' },
  ];
  return (
    <>
      <PageHero eyebrow="FAQs" title="Frequently asked questions" />
      <section className="section pt0"><div className="container narrow"><Accordion items={[...faqs, ...more]} /></div></section>
      <CTA />
    </>
  );
}

/* ─────────── Contact ─────────── */
export function Contact() {
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', message: '', website: '' });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.phone || !form.message) return;
    setError(''); setSending(true);
    try { await api.contact(form); setSent(true); }
    catch (err) { setError(err.message); }
    finally { setSending(false); }
  };
  return (
    <>
      <PageHero eyebrow="Contact" title="Visit the clinic" text={`We are in ${clinic.city}. Book online, call, or send a WhatsApp message and we will reply during opening hours.`} />
      <section className="section pt0">
        <div className="container contact-grid">
          <div className="contact-cards">
            <div className="panel"><Icon name="pin" /><div><b>Address</b><p>{clinic.address}</p><p className="muted small">{clinic.landmark}</p><a href={clinic.mapUrl} className="u-link" target="_blank" rel="noreferrer">Get directions</a></div></div>
            <div className="panel"><Icon name="phone" /><div><b>Phone</b><p>{clinic.phone}</p></div></div>
            <div className="panel"><Icon name="chat" /><div><b>WhatsApp</b><p><a href={waLink()} className="u-link" target="_blank" rel="noreferrer">Message us</a></p></div></div>
            <div className="panel"><Icon name="mail" /><div><b>Email</b><p>{clinic.email}</p></div></div>
            <div className="panel"><Icon name="clock" /><div><b>Hours</b>{clinic.hours.map(([d, h]) => <p key={d} className="hours"><span>{d}</span><span>{h}</span></p>)}</div></div>
          </div>
          <div>
            <div className="map" role="img" aria-label="Map placeholder"><Icon name="pin" size={34} /><span>Embedded Google Map</span></div>
            <form className="panel form" onSubmit={submit} noValidate>
              <h3>Send a message</h3>
              {sent ? <p className="ok"><Icon name="check" /> Thank you, {form.name}. Your message has reached the clinic and we will reply during opening hours.</p> : (
                <>
                  <label>Name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
                  <label>Phone<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required /></label>
                  <label>Message<textarea rows="4" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required placeholder="Please do not share detailed medical history here." /></label>
                  <input className="hp" tabIndex="-1" autoComplete="off" aria-hidden="true" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
                  {error && <p className="f-error">{error}</p>}
                  <Button type="submit" disabled={!form.name || !form.phone || !form.message || sending}>{sending ? 'Sending…' : 'Send message'}</Button>
                  <p className="small muted">We use your details only to reply to you.</p>
                </>
              )}
            </form>
          </div>
        </div>
        <div className="container"><div className="notice"><Icon name="shield" size={20} /><p>For urgent medical problems, please go to the nearest hospital emergency department.</p></div></div>
      </section>
    </>
  );
}

/* ─────────── Legal ─────────── */
const legal = {
  privacy: ['Privacy policy', ['We collect your name, phone number, optional email and booking details to schedule and remind you about appointments.', 'We do not ask for detailed medical history online. Clinical notes are kept only in the clinic system, visible to the doctor.', 'Data is stored securely, never sold or shared with advertisers, and you may request a copy or deletion at any time.', 'Analytics and advertising cookies load only after you accept them.']],
  terms: ['Terms of use', ['Content on this website is general information about treatments offered at the clinic.', 'Booking a slot online reserves time with the doctor; treatment is provided only after consultation and consent.', 'Prices shown are indicative and confirmed in writing after consultation.']],
  disclaimer: ['Medical disclaimer', ['The information on this website does not replace a medical consultation. Patients must consult the doctor before any treatment.', 'Individual results vary. Before-and-after photos show real patients who gave written consent and are not a guarantee of results.', 'For urgent medical problems, go to the nearest hospital emergency department.']],
  cancellation: ['Cancellation policy', [`You can cancel, or ask to move, your appointment online up to ${bookingRules.cancellationCutoffHours} hours before it, from My appointments on this website.`, 'Later changes can be made by phone during opening hours.', 'Repeated missed appointments may require a deposit for future bookings.']],
};
export function Legal({ kind }) {
  const [title, items] = legal[kind] || legal.privacy;
  return (
    <>
      <PageHero eyebrow="Legal" title={title} text="Template text — to be reviewed by the clinic and a legal adviser before launch." />
      <section className="section pt0"><div className="container narrow prose">{items.map((p) => <p key={p}>{p}</p>)}</div></section>
    </>
  );
}

export function NotFound() {
  return <PageHero eyebrow="404" title="This page could not be found"><div className="hero-actions"><Button to="home">Back to home</Button></div></PageHero>;
}
