// #doctors — every doctor taking patients; #doctor-<slug> — one doctor's profile, hours and treatments.
import Icon from '../components/Icon.jsx';
import { Button } from '../components/ui.jsx';
import { Link } from '../router.jsx';
import { useSession } from '../session.jsx';
import { initials } from './Book.jsx';

function Shell({ eyebrow, title, text, children }) {
  return (
    <>
      <section className="page-hero"><div className="container"><p className="eyebrow">{eyebrow}</p><h1 className="display lg">{title}</h1>{text && <p className="lede">{text}</p>}</div></section>
      <section className="section pt0"><div className="container">{children}</div></section>
    </>
  );
}

function Portrait({ d, large }) {
  return d.photoUrl
    ? <img className={`doc-photo ${large ? 'lg' : ''}`} src={d.photoUrl} alt={`Portrait of ${d.name}`} loading="lazy" />
    : <span className={`doc-photo doc-initials ${large ? 'lg' : ''}`} aria-hidden="true">{initials(d.name)}</span>;
}

export function Doctors() {
  const { catalog, catalogError } = useSession();
  return (
    <Shell eyebrow="Our doctors" title="Meet the doctors" text="Every treatment is assessed and performed by a registered doctor. Choose who you would like to see.">
      {catalogError && <div className="notice warn"><Icon name="clock" size={20} /><p>{catalogError.message}</p></div>}
      {!catalog ? !catalogError && <p className="muted">Loading…</p> : !catalog.doctors.length ? <p className="muted">Doctor profiles will appear here soon.</p> : (
        <div className="doc-grid">
          {catalog.doctors.map((d) => (
            <article key={d.slug} className="doc-card panel">
              <Portrait d={d} />
              <div>
                <h3><Link to={`doctor-${d.slug}`}>{d.name}</Link></h3>
                <p className="muted small">{[d.title, d.department?.name].filter(Boolean).join(' · ')}</p>
                {d.specialties.length > 0 && <p className="chips">{d.specialties.map((s) => <span key={s} className="chip">{s}</span>)}</p>}
                <p className="small">{workingDays(d)}</p>
                <div className="doc-actions">
                  <Button small variant="outline" to={`doctor-${d.slug}`} icon="user">Profile</Button>
                  {d.acceptsOnlineBooking && <Button small to={`book-with-${d.slug}`} icon="calendar">Book</Button>}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </Shell>
  );
}

const workingDays = (d) => {
  const days = d.hours.filter((h) => h.windows.length).map((h) => h.name.slice(0, 3));
  return days.length ? `Sees patients ${days.join(', ')}` : 'Not taking appointments at the moment';
};

export function DoctorProfile({ slug }) {
  const { catalog } = useSession();
  const d = catalog?.doctors.find((x) => x.slug === slug);
  if (!catalog) return <Shell eyebrow="Doctor" title="Loading…" />;
  if (!d) return <Shell eyebrow="Doctor" title="Doctor not found"><Button to="doctors" icon="arrowL">All doctors</Button></Shell>;
  const services = d.offersAllServices ? catalog.services : catalog.services.filter((s) => d.services.some((x) => x.id === s.id));
  return (
    <>
      <section className="page-hero">
        <div className="container doc-hero">
          <Portrait d={d} large />
          <div>
            <p className="eyebrow">{d.department?.name || 'Doctor'}</p>
            <h1 className="display lg">{d.name}</h1>
            <p className="lede">{[d.title, d.qualifications].filter(Boolean).join(' · ')}</p>
            {d.registrationNo && <p className="small muted"><Icon name="shield" size={16} /> {d.registrationNo}</p>}
            {d.acceptsOnlineBooking && <div className="hero-actions"><Button to={`book-with-${d.slug}`}>Book with {d.name.split(' ').slice(0, 2).join(' ')}</Button></div>}
          </div>
        </div>
      </section>
      <section className="section pt0">
        <div className="container doc-detail">
          <div>
            {d.bio && <><h2 className="muted-title">About</h2><p className="prose">{d.bio}</p></>}
            <h2 className="muted-title">Treatments</h2>
            <ul className="checklist">{services.map((s) => <li key={s.id}><Icon name="check" size={18} /><span><Link to={`book-${s.slug}`} className="u-link">{s.name}</Link> <span className="muted small">· {s.duration} min</span></span></li>)}</ul>
          </div>
          <aside className="panel">
            <h3>Clinic hours</h3>
            {d.hours.map((h) => <p key={h.day} className="hours"><span>{h.name}</span><span>{h.windows.length ? h.windows.map((w) => w.label).join(', ') : 'Not available'}</span></p>)}
            <p className="small muted">Exact free times are shown when you book.</p>
          </aside>
        </div>
      </section>
    </>
  );
}
