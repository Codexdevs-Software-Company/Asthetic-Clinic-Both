import { useEffect } from 'react';
import { useRoute } from './router.jsx';
import { Footer, Header, StickyBook } from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import Book from './pages/Book.jsx';
import Account from './pages/Account.jsx';
import AuthPage from './pages/Auth.jsx';
import { Doctors, DoctorProfile } from './pages/Doctors.jsx';
import { SessionProvider, useSession } from './session.jsx';
import Icon from './components/Icon.jsx';
import { About, Contact, Faqs, Legal, NotFound, Pricing, Results, Reviews, TreatmentDetail, Treatments } from './pages/Pages.jsx';
import StyleGuide from './pages/StyleGuide.jsx';
import { clinic } from './config.js';
import { treatments } from './data.js';

const titles = { home: 'Aesthetic Medicine', treatments: 'Treatments', about: 'About the Doctor', results: 'Results', pricing: 'Pricing', reviews: 'Reviews', faqs: 'FAQs', contact: 'Contact', book: 'Book an Appointment', account: 'My Account', login: 'Sign In', register: 'Create Account', doctors: 'Our Doctors', doctor: 'Doctor', style: 'Style Guide' };

function page(route) {
  if (route === 'home') return <Home />;
  if (route === 'treatments') return <Treatments />;
  if (route.startsWith('treatments-')) return <Treatments key={route} initialCat={route.slice(11)} />;
  if (route.startsWith('treatment-')) return <TreatmentDetail slug={route.slice(10)} />;
  if (route === 'book') return <Book />;
  if (route.startsWith('book-')) return <Book key={route} preset={route.slice(5)} />;
  if (route === 'style-guide') return <StyleGuide />;
  if (route === 'login' || route === 'register') return <AuthPage key={route} mode={route} />;
  if (route === 'account') return <Account />;
  if (route.startsWith('account-')) return <Account key={route} tab={route.slice(8)} />;
  if (route.startsWith('manage-')) return <Account />; // links from older confirmation messages
  if (route === 'doctors') return <Doctors />;
  if (route.startsWith('doctor-')) return <DoctorProfile key={route} slug={route.slice(7)} />;
  if (route.startsWith('legal-')) return <Legal kind={route.slice(6)} />;
  const map = { about: About, results: Results, pricing: Pricing, reviews: Reviews, faqs: Faqs, contact: Contact };
  const P = map[route];
  return P ? <P /> : <NotFound />;
}

export default function App() {
  return <SessionProvider><Site /></SessionProvider>;
}

/** A short message when the clinic updates one of the patient's appointments. */
function LiveToast() {
  const { flash, dismissFlash } = useSession();
  if (!flash) return null;
  return (
    <div className="live-toast" role="status" aria-live="polite">
      <Icon name="spark" size={20} />
      <a href="#account" onClick={dismissFlash}><b>Update from the clinic</b><span>{flash}</span></a>
      <button onClick={dismissFlash} aria-label="Dismiss"><Icon name="close" size={18} /></button>
    </div>
  );
}

function Site() {
  const route = useRoute();
  useEffect(() => {
    const t = route.startsWith('treatment-') ? treatments.find((x) => x.slug === route.slice(10))?.name : titles[route.split('-')[0]];
    document.title = `${t || 'Aesthetic Medicine'} | ${clinic.name}`;
  }, [route]);
  return (
    <>
      <a href="#main" className="skip" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
      <Header route={route} />
      <main id="main" tabIndex="-1" key={route}>{page(route)}</main>
      <Footer />
      <StickyBook route={route} />
      <LiveToast />
    </>
  );
}
