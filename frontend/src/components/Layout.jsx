import { useEffect, useState } from 'react';
import { Link } from '../router.jsx';
import Icon from './Icon.jsx';
import { clinic } from '../config.js';
import { useSession } from '../session.jsx';

const nav = [
  ['home', 'Home'], ['treatments', 'Treatments'], ['doctors', 'Doctors'], ['about', 'About'], ['results', 'Results'], ['pricing', 'Pricing'], ['contact', 'Contact'],
];

export const waLink = (text = 'Hello, I would like to book a consultation.') => `https://wa.me/${clinic.whatsapp}?text=${encodeURIComponent(text)}`;

export function Header({ route }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => setOpen(false), [route]);
  const active = (k) => route === k || (k === 'treatments' && route.startsWith('treatment')) || (k === 'doctors' && route.startsWith('doctor'));
  return (
    <header className={`header ${scrolled ? 'scrolled' : ''}`}>
      <div className="container header-inner">
        <Link to="home" className="brand" aria-label={`${clinic.name} home`}>
          <span className="brand-mark">M</span>
          <span className="brand-text"><b>{clinic.name}</b><small>Skin · Laser · Hair</small></span>
        </Link>
        <nav className={`nav ${open ? 'open' : ''}`} aria-label="Main">
          {nav.map(([k, l]) => <Link key={k} to={k} className={active(k) ? 'active' : ''}>{l}</Link>)}
          <AccountLink route={route} mobile />
          <Link to="book" className="btn btn-solid btn-sm nav-book">Book Appointment</Link>
        </nav>
        <AccountLink route={route} />
        <Link to="book" className="btn btn-solid btn-sm header-book">Book Appointment</Link>
        <button className="menu-btn" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>
          <Icon name={open ? 'close' : 'menu'} />
        </button>
      </div>
    </header>
  );
}

/** "Sign in" for visitors; "My appointments" with an unread badge for signed-in patients. */
function AccountLink({ route, mobile }) {
  const { user, unread } = useSession();
  const cls = `acct-link ${mobile ? 'acct-mobile' : 'acct-desktop'} ${route.startsWith('account') ? 'active' : ''}`;
  if (user === undefined) return null;
  if (!user) return <Link to="login" className={cls}><Icon name="user" size={18} />Sign in</Link>;
  return (
    <Link to="account" className={cls} aria-label={`My appointments${unread ? `, ${unread} new updates` : ''}`}>
      <Icon name="user" size={18} /><span>My appointments</span>{unread > 0 && <span className="count">{unread}</span>}
    </Link>
  );
}

export function StickyBook({ route }) {
  if (route.startsWith('book') || route.startsWith('account')) return null;
  return (
    <div className="sticky-book">
      <a href={waLink()} target="_blank" rel="noreferrer" className="sb-wa" aria-label="WhatsApp"><Icon name="chat" /></a>
      <Link to="book" className="btn btn-solid">Book Appointment <Icon name="arrow" size={18} /></Link>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div>
          <div className="brand light"><span className="brand-mark">M</span><span className="brand-text"><b>{clinic.name}</b><small>Skin · Laser · Hair</small></span></div>
          <p className="footer-note">Expert aesthetic care by {clinic.doctor}. Honest advice, natural results.</p>
          <div className="social">
            <a href={clinic.social.instagram} aria-label="Instagram"><Icon name="instagram" size={20} /></a>
            <a href={clinic.social.facebook} aria-label="Facebook"><Icon name="facebook" size={20} /></a>
          </div>
        </div>
        <div>
          <h4>Visit</h4>
          <p>{clinic.address}</p>
          <p className="muted">{clinic.landmark}</p>
          <a href={clinic.mapUrl} target="_blank" rel="noreferrer" className="u-link">Open in Google Maps</a>
        </div>
        <div>
          <h4>Hours</h4>
          {clinic.hours.map(([d, h]) => <p key={d} className="hours"><span>{d}</span><span>{h}</span></p>)}
        </div>
        <div>
          <h4>Explore</h4>
          <Link to="treatments">Treatments</Link><Link to="doctors">Our doctors</Link><Link to="about">About the clinic</Link><Link to="results">Results</Link>
          <Link to="reviews">Reviews</Link><Link to="faqs">FAQs</Link><Link to="book">Book online</Link><Link to="account">My appointments</Link>
        </div>
      </div>
      <div className="container footer-legal">
        <p>The information on this website is general and does not replace a consultation. Individual results vary. For urgent medical problems, go to the nearest hospital emergency department.</p>
        <div className="legal-links">
          <Link to="legal-privacy">Privacy</Link><Link to="legal-terms">Terms</Link><Link to="legal-disclaimer">Medical disclaimer</Link><Link to="legal-cancellation">Cancellation policy</Link><Link to="style-guide">Style guide</Link>
        </div>
        <p className="muted">© {new Date().getFullYear()} {clinic.name}. {clinic.registration}.</p>
      </div>
    </footer>
  );
}

export function CTA() {
  return (
    <section className="cta">
      <div className="container cta-inner">
        <div>
          <p className="eyebrow light">Begin with a conversation</p>
          <h2 className="display">Ready to talk about your skin?</h2>
          <p className="lede">Book a private consultation with {clinic.doctor}. You will leave with an honest assessment and a clear plan.</p>
        </div>
        <div className="cta-actions">
          <Link to="book" className="btn btn-light">Book Appointment <Icon name="arrow" size={18} /></Link>
          <a href={waLink()} target="_blank" rel="noreferrer" className="btn btn-ghost-light"><Icon name="chat" size={18} /> WhatsApp</a>
          <p className="cta-phone"><Icon name="phone" size={16} /> {clinic.phone}</p>
        </div>
      </div>
    </section>
  );
}
