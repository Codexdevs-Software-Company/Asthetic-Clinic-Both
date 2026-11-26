// Patient sign-in and registration: a page (#login, #register) and an inline panel used during booking.
import { useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Button } from '../components/ui.jsx';
import { Link, go } from '../router.jsx';
import { clinic } from '../config.js';
import { useSession } from '../session.jsx';
import { emailOk, phoneOk } from '../booking.js';

export function AuthForms({ initial = 'login', onDone, compact }) {
  const { login, register } = useSession();
  const [mode, setMode] = useState(initial);
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', consentContact: true });
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const errors = mode === 'login'
    ? { email: !emailOk(f.email) ? 'Enter your email address' : '', password: !f.password ? 'Enter your password' : '' }
    : {
      name: f.name.trim().length < 2 ? 'Please enter your full name' : '',
      email: !emailOk(f.email) ? 'Enter a valid email address' : '',
      phone: !phoneOk(f.phone) ? 'Enter a valid mobile number, e.g. 0300 1234567' : '',
      password: f.password.length < 8 ? 'Use at least 8 characters' : '',
    };
  const valid = !Object.values(errors).some(Boolean);

  const submit = async (e) => {
    e.preventDefault(); setTouched(true); setError('');
    if (!valid) return;
    setBusy(true);
    try {
      if (mode === 'login') await login(f.email.trim(), f.password);
      else await register({ name: f.name.trim(), email: f.email.trim(), phone: f.phone, password: f.password, consentContact: f.consentContact });
      onDone?.();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const err = (k) => touched && errors[k];

  return (
    <form className={`auth-form ${compact ? 'compact' : ''}`} onSubmit={submit} noValidate>
      <div className="seg auth-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'on' : ''} onClick={() => { setMode('login'); setError(''); setTouched(false); }}>Sign in</button>
        <button type="button" role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'on' : ''} onClick={() => { setMode('register'); setError(''); setTouched(false); }}>Create account</button>
      </div>
      <div className="form-grid">
        {mode === 'register' && (
          <label className={`field ${err('name') ? 'has-error' : ''}`}><span className="f-label">Full name <i>*</i></span>
            <input value={f.name} onChange={set('name')} autoComplete="name" />{err('name') && <span className="f-error">{errors.name}</span>}</label>
        )}
        <label className={`field ${err('email') ? 'has-error' : ''}`}><span className="f-label">Email <i>*</i></span>
          <input type="email" value={f.email} onChange={set('email')} autoComplete={mode === 'login' ? 'username' : 'email'} inputMode="email" />{err('email') && <span className="f-error">{errors.email}</span>}</label>
        {mode === 'register' && (
          <label className={`field ${err('phone') ? 'has-error' : ''}`}><span className="f-label">Mobile number <i>*</i></span>
            <input value={f.phone} onChange={set('phone')} autoComplete="tel" inputMode="tel" placeholder="0300 1234567" />
            {err('phone') ? <span className="f-error">{errors.phone}</span> : <span className="f-hint">For confirmations and reminders</span>}</label>
        )}
        <label className={`field ${err('password') ? 'has-error' : ''}`}><span className="f-label">Password <i>*</i></span>
          <input type="password" value={f.password} onChange={set('password')} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
          {err('password') ? <span className="f-error">{errors.password}</span> : mode === 'register' && <span className="f-hint">At least 8 characters</span>}</label>
      </div>
      {mode === 'register' && (
        <label className="check"><input type="checkbox" checked={f.consentContact} onChange={set('consentContact')} />
          <span>Send me appointment confirmations and reminders by WhatsApp, SMS or email.</span></label>
      )}
      {error && <div className="notice warn" role="alert"><Icon name="clock" size={20} /><p>{error}</p></div>}
      <div className="step-actions">
        <span className="small muted">{mode === 'login' ? <>Forgot your password? Call {clinic.phone}.</> : <>By creating an account you agree to our <Link to="legal-privacy" className="u-link">privacy policy</Link>.</>}</span>
        <Button type="submit" icon={mode === 'login' ? 'arrow' : 'check'} disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</Button>
      </div>
    </form>
  );
}

export default function AuthPage({ mode }) {
  const { user } = useSession();
  return (
    <section className="booking">
      <div className="container booking-grid">
        <aside className="booking-side">
          <p className="eyebrow">Patient account</p>
          <h1 className="display lg">{mode === 'register' ? 'Create your account' : 'Welcome back'}</h1>
          <p className="lede">Book appointments, follow their status as the clinic confirms them, and reschedule or cancel online.</p>
          <div className="side-card">
            <p><Icon name="shield" size={18} />Your details are only used to manage your appointments.</p>
            <p><Icon name="chat" size={18} />Prefer to talk? Call {clinic.phone}.</p>
          </div>
        </aside>
        <div className="booking-card">
          {user ? (
            <div className="step">
              <h2>You are signed in</h2>
              <p className="lede">Signed in as {user.name} ({user.email}).</p>
              <div className="step-actions"><Button to="book" variant="outline" icon="calendar">Book an appointment</Button><Button to="account">My appointments</Button></div>
            </div>
          ) : (
            <div className="step"><h2>{mode === 'register' ? 'Your details' : 'Sign in'}</h2><AuthForms key={mode} initial={mode} onDone={() => { if (/^#(login|register)$/.test(window.location.hash)) go('account'); }} /></div>
          )}
        </div>
      </div>
    </section>
  );
}
