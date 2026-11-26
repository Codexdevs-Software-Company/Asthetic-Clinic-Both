import { Link } from '../router.jsx';
import Icon from '../components/Icon.jsx';
import { Accordion, BeforeAfter, Button, Eyebrow, Photo, SectionHead } from '../components/ui.jsx';
import { CTA, waLink } from '../components/Layout.jsx';
import { categories, faqs, results, reviews, treatments, trust } from '../data.js';
import { clinic } from '../config.js';
import { images } from '../images.js';

export default function Home() {
  const featured = ['hydrafacial', 'acne-scars', 'botox', 'laser-hair-removal'].map((s) => treatments.find((t) => t.slug === s));
  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy reveal">
            <p className="script">{clinic.tagline}</p>
            <h1 className="display xl">Confident skin.<br /><em>Natural</em> results.</h1>
            <p className="lede">Expert aesthetic care by {clinic.doctor} in {clinic.city}. Every plan begins with an honest consultation and is shaped around you.</p>
            <div className="hero-actions">
              <Button to="book">Book a consultation</Button>
              <Button href={waLink()} variant="outline" icon="chat">WhatsApp us</Button>
            </div>
            <div className="hero-meta">
              <span><Icon name="shield" size={18} /> {clinic.registration}</span>
              <span><Icon name="clock" size={18} /> Online booking, 24/7</span>
            </div>
          </div>
          <div className="hero-visual reveal d2">
            <Photo img={images.doctorPortrait} ratio="4/5" tone="mid" className="hero-photo" eager />
            <div className="hero-card">
              <span className="hc-icon"><Icon name="calendar" /></span>
              <div><b>Next available</b><span>Book in three simple steps</span></div>
            </div>
          </div>
        </div>
      </section>

      <section className="trust">
        <div className="container trust-grid">
          {trust.map((t) => (
            <div className="trust-item" key={t.title}>
              <Icon name={t.icon} size={26} />
              <div><b>{t.title}</b><p>{t.text}</p></div>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHead eyebrow="Treatments" title="Care for every concern" text="Choose a category to explore treatments, or book a consultation and let the doctor guide you." center />
          <div className="cat-grid">
            {categories.map((c) => (
              <Link to={`treatments-${c.id}`} className="cat" key={c.id}>
                <span className="cat-ring"><Icon name={c.icon} size={30} /></span>
                <b>{c.name}</b>
                <span>{c.blurb}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section tinted">
        <div className="container split">
          <Photo img={images.clinicRoom} ratio="5/4" tone="light" />
          <div>
            <SectionHead eyebrow={`Why ${clinic.name}`} title="Medical expertise, a calm setting" text="A small, doctor-led clinic where you are seen by the same physician from consultation to aftercare." />
            <ul className="checklist">
              {['Qualified, registered doctor for every treatment', 'Comfortable, modern clinic', 'Personalised treatment plans', 'Strict hygiene and safety protocols', 'Clear pricing, agreed before you begin'].map((x) => (
                <li key={x}><Icon name="check" size={18} />{x}</li>
              ))}
            </ul>
            <Button to="about" variant="outline">Meet the doctor</Button>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="head-row">
            <SectionHead eyebrow="Popular" title="Signature treatments" />
            <Link to="treatments" className="u-link">View all treatments <Icon name="arrow" size={16} /></Link>
          </div>
          <div className="t-grid">
            {featured.map((t) => <TreatmentCard key={t.slug} t={t} />)}
          </div>
        </div>
      </section>

      <section className="section tinted">
        <div className="container">
          <div className="head-row">
            <SectionHead eyebrow="Results" title="Real progress, honestly shown" text="Shared with each patient's written consent. No filters, no retouching." />
            <Link to="results" className="u-link">Full gallery <Icon name="arrow" size={16} /></Link>
          </div>
          <div className="ba-grid">
            {results.slice(0, 3).map((r) => <BeforeAfter key={r.treatment} caption={r.treatment} sub={r.sessions} before={images.skin[r.skin].before} after={images.skin[r.skin].after} isReal={images.skin[r.skin].isReal} />)}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container split reverse">
          <div>
            <Eyebrow>Meet the doctor</Eyebrow>
            <h2 className="display">{clinic.doctor}</h2>
            <p className="muted-title">{clinic.doctorTitle}</p>
            <blockquote className="quote">“Good aesthetic medicine should look like you on your best day — rested, healthy and natural.”</blockquote>
            <p className="lede">Dr. Mujahid is an aesthetic physician focused on skin health, acne and scarring, pigmentation, laser and hair restoration. Every plan begins with an honest assessment and aims for results that look like you. [Replace with the doctor's own biography.]</p>
            <div className="creds">
              <span><Icon name="shield" size={18} />{clinic.registration}</span>
              <span><Icon name="plan" size={18} />[Qualification]</span>
            </div>
            <Button to="about">About {clinic.doctor}</Button>
          </div>
          <Photo img={images.doctorClinic} ratio="4/5" tone="mid" />
        </div>
      </section>

      <section className="section tinted">
        <div className="container">
          <SectionHead eyebrow="Patient stories" title="In their words" center />
          <div className="review-grid">
            {reviews.map((r) => (
              <figure className="review" key={r.name}>
                <div className="stars">{Array.from({ length: r.rating }).map((_, i) => <Icon key={i} name="star" size={15} />)}</div>
                <blockquote>{r.text}</blockquote>
                <figcaption><b>{r.name}</b> · {r.treatment}</figcaption>
              </figure>
            ))}
          </div>
          <p className="center small muted">Reviews are shared with permission. <Link to="reviews" className="u-link">Read more reviews</Link></p>
        </div>
      </section>

      <section className="section">
        <div className="container split faq-split">
          <SectionHead eyebrow="FAQs" title="Questions, answered" text="Still unsure? Message us on WhatsApp or book a consultation." />
          <Accordion items={faqs} />
        </div>
      </section>

      <CTA />
    </>
  );
}

export function TreatmentCard({ t }) {
  return (
    <Link to={`treatment-${t.slug}`} className="t-card">
      <Photo img={images.treatment(t.slug, t.image)} ratio="4/3" tone="light" sizes="(max-width: 620px) 100vw, (max-width: 1100px) 50vw, 25vw" />
      <div className="t-body">
        <span className="t-cat">{t.category}</span>
        <h3>{t.name}</h3>
        <p>{t.benefit}</p>
        <div className="t-meta"><span><Icon name="clock" size={15} />{t.duration} min</span><span className="u-link">Learn more <Icon name="arrow" size={15} /></span></div>
      </div>
    </Link>
  );
}
