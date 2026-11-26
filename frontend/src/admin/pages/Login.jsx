import { useState } from 'react';
import { api } from '../client.js';
import { clinic } from '../../config.js';
import { Btn } from '../ui.jsx';

export default function Login({ onSignedIn }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setError(''); setBusy(true);
    try { onSignedIn(await api.login(email, password)); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <div className="login">
      <div className="login-art" aria-hidden="true">
        <span className="mark mark-lg">M</span>
        <p className="login-quote">Expert care,<br /><em>calmly run.</em></p>
        <small>{clinic.name} · Staff</small>
      </div>
      <form className="login-card" onSubmit={submit} noValidate>
        <p className="eyebrow">Staff dashboard</p>
        <h1>Sign in</h1>
        <p className="muted">For clinic staff only. Patient details are confidential.</p>
        <label className="fld"><span>Email</span><input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></label>
        <label className="fld"><span>Password</span><input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        {error && <p className="form-err" role="alert">{error}</p>}
        <Btn type="submit" icon="lock" disabled={busy || !email || !password}>{busy ? 'Signing in…' : 'Sign in'}</Btn>
        <p className="small muted">Forgot your password? Ask the clinic admin to reset it. Patients sign in on the clinic website.</p>
      </form>
    </div>
  );
}
