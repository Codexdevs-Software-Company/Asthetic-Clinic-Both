// Patient portal: #account (upcoming), #account-past, #account-notifications, #account-profile.
// Updates from the clinic (approved, rejected, moved…) arrive live and the lists refresh themselves.
import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Button } from '../components/ui.jsx';
import { waLink } from '../components/Layout.jsx';
import { Link } from '../router.jsx';
import { clinic } from '../config.js';
import { fmtTime, fromYmd, longDate, phoneOk, ymd } from '../booking.js';
import { api } from '../api.js';
import { useSession } from '../session.jsx';
import { Schedule } from './Book.jsx';
import AuthPage from './Auth.jsx';

export const STATUS = { pending: 'Awaiting confirmation', confirmed: 'Confirmed', rejected: 'Not accepted', cancelled: 'Cancelled', completed: 'Completed', no_show: 'Missed' };
const TABS = [['', 'Upcoming'], ['past', 'Past'], ['notifications', 'Notifications'], ['profile', 'Profile']];
const stamp = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function useData(fn, deps) {
  const [s, set] = useState({ data: null, error: null });
  const load = useCallback(() => { fn().then((data) => set({ data, error: null }), (error) => set((x) => ({ ...x, error }))); }, deps); // eslint-disable-line
  useEffect(load, [load]);
  return { ...s, reload: load };
}

export default function Account({ tab = '' }) {
  const { user, unread, logout } = useSession();
  if (user === undefined) return <section className="section"><div className="container"><p className="muted">Loading…</p></div></section>;
  if (!user) { sessionStorage.setItem('after-sign-in', `account${tab ? '-' + tab : ''}`); return <AuthPage mode="login" />; }
  return (
    <section className="portal">
      <div className="container">
        <header className="portal-head">
          <div>
            <p className="eyebrow">My account</p>
            <h1 className="display">Hello, {user.name.split(' ')[0]}</h1>
          </div>
          <div className="portal-actions">
            <Button to="book" icon="plus">Book appointment</Button>
            <Button variant="text" icon="arrow" onClick={logout}>Sign out</Button>
          </div>
        </header>
        <nav className="tabs portal-tabs" aria-label="Account sections">
          {TABS.map(([k, l]) => <Link key={k} to={k ? `account-${k}` : 'account'} className={tab === k ? 'on' : ''} aria-current={tab === k ? 'page' : undefined}>{l}{k === 'notifications' && unread > 0 && <span className="count">{unread}</span>}</Link>)}
        </nav>
        {tab === '' && <Appointments scope="upcoming" />}
        {tab === 'past' && <Appointments scope="past" />}
        {tab === 'notifications' && <Notifications />}
        {tab === 'profile' && <Profile />}
      </div>
    </section>
  );
}

function Appointments({ scope }) {
  const { version } = useSession();
  const list = useData(() => api.appointments(scope), [scope, version]);
  if (list.error) return <div className="notice warn"><Icon name="clock" size={20} /><p>{list.error.message} <button className="u-link" onClick={list.reload}>Try again</button></p></div>;
  if (!list.data) return <p className="muted">Loading your appointments…</p>;
  if (!list.data.length) return (
    <div className="panel empty-state">
      <Icon name="calendar" size={28} />
      <h3>{scope === 'upcoming' ? 'No upcoming appointments' : 'No past appointments yet'}</h3>
      {scope === 'upcoming' && <><p className="muted">Book a consultation or treatment online in a few steps.</p><Button to="book">Book appointment</Button></>}
    </div>
  );
  return <div className="appt-list">{list.data.map((a) => <AppointmentCard key={a.ref} a={a} onChange={list.reload} />)}</div>;
}

function AppointmentCard({ a: initial, onChange }) {
  const { catalog } = useSession();
  const [a, setA] = useState(initial);
  useEffect(() => setA(initial), [initial]);
  const [mode, setMode] = useState('view'); // view | move | confirm-move | cancel
  const [date, setDate] = useState(null);
  const [start, setStart] = useState(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const active = ['pending', 'confirmed'].includes(a.status);
  const req = a.rescheduleRequest;
  const cutoff = catalog?.rules.cancellationCutoffHours ?? 12;
  const card = useRef(null);
  const reveal = () => setTimeout(() => card.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);

  const act = async (fn, done) => {
    setBusy(true); setError('');
    try { const b = await fn(); setA(b); setMode('view'); setReason(''); setNotice(done); onChange(); reveal(); }
    catch (e) { setError(e.message); if (e.code === 'slot_taken') { setStart(null); setMode('move'); } }
    finally { setBusy(false); }
  };

  if (mode === 'move') {
    return (
      <article className="appt appt-open">
        <Schedule item={{ slug: a.service.slug, name: a.service.name, duration: a.duration }} doctor={a.doctor} windowDays={catalog?.rules.windowDays} date={date} start={start}
          setDate={(d) => { setDate(d); setStart(null); }} setStart={setStart} error={error} title="Ask for a new time" nextLabel="Continue" backLabel="Keep current time" currentRef={a.ref}
          onBack={() => { setMode('view'); setError(''); reveal(); }} onNext={() => { setMode('confirm-move'); reveal(); }} />
      </article>
    );
  }

  return (
    <article className={`appt appt-${a.status}`} ref={card}>
      <div className="appt-when">
        <b>{fromYmd(a.date).toLocaleDateString('en-GB', { day: 'numeric' })}</b>
        <span>{fromYmd(a.date).toLocaleDateString('en-GB', { month: 'short' })}</span>
        <small>{fmtTime(a.start)}</small>
      </div>
      <div className="appt-body">
        <div className="appt-top">
          <h3>{a.service.name}</h3>
          <span className={`status status-${a.status}`}>{STATUS[a.status]}</span>
        </div>
        <p className="muted">{longDate(a.date)}, {fmtTime(a.start)} {clinic.timeZoneLabel} · {a.duration} min · with {a.doctor.name}{a.visitType === 'video' ? ' · Video call' : ''}</p>
        <p className="small muted">Reference <b className="mono">{a.ref}</b></p>
        {notice && <p className="ok small"><Icon name="check" size={18} /> {notice}</p>}
        {error && mode !== 'move' && <div className="notice warn"><Icon name="clock" size={20} /><p>{error}</p></div>}
        {a.status === 'pending' && <p className="appt-note"><Icon name="clock" size={18} />The clinic is reviewing your request. This page updates as soon as they reply.</p>}
        {['rejected', 'cancelled'].includes(a.status) && a.statusReason && <p className="appt-note"><Icon name="chat" size={18} />{a.status === 'rejected' ? 'From the clinic' : a.cancelledBy === 'clinic' ? 'Cancelled by the clinic' : 'Your reason'}: {a.statusReason}</p>}
        {req?.status === 'pending' && (
          <div className="appt-request">
            <Icon name="calendar" size={18} />
            <p>You asked to move this to <b>{longDate(req.date)}, {fmtTime(req.start)}</b>. That time is held for you while the clinic decides; your current time stays booked until then.</p>
            <Button small variant="outline" icon="close" disabled={busy} onClick={() => act(() => api.withdrawRequest(a.ref), 'Request withdrawn. Your original time is unchanged.')}>Withdraw request</Button>
          </div>
        )}
        {req && req.status === 'declined' && active && <p className="appt-note"><Icon name="chat" size={18} />Your request for a new time was not possible{req.response ? `: ${req.response}` : '.'}</p>}

        {mode === 'confirm-move' && (
          <div className="appt-panel">
            <p>Ask to move to <b>{longDate(ymd(date))}, {fmtTime(start)}</b>?</p>
            <label className="field"><span className="f-label">Reason (optional)</span><input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="e.g. Work commitment" /></label>
            <div className="step-actions">
              <Button variant="text" icon="arrowL" onClick={() => setMode('move')}>Choose another time</Button>
              <Button icon="check" disabled={busy} onClick={() => act(() => api.requestReschedule(a.ref, ymd(date), start, reason || undefined), 'Request sent. The clinic will confirm the new time.')}>{busy ? 'Sending…' : 'Send request'}</Button>
            </div>
          </div>
        )}
        {mode === 'cancel' && (
          <div className="appt-panel">
            <p>Cancel your {a.service.name} on {longDate(a.date)}?</p>
            <label className="field"><span className="f-label">Reason (optional)</span><textarea rows="2" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="This helps us offer the time to someone else" /></label>
            <div className="step-actions">
              <Button variant="text" icon="arrowL" onClick={() => setMode('view')}>Keep appointment</Button>
              <Button icon="close" disabled={busy} onClick={() => act(() => api.cancel(a.ref, reason || undefined), 'Your appointment is cancelled.')}>{busy ? 'Cancelling…' : 'Yes, cancel it'}</Button>
            </div>
          </div>
        )}

        {mode === 'view' && (
          <div className="appt-actions">
            {active && a.canChange && req?.status !== 'pending' && <Button small variant="outline" icon="calendar" onClick={() => { setMode('move'); setNotice(''); setDate(null); setStart(null); }}>Ask for a new time</Button>}
            {active && a.canChange && <Button small variant="outline" icon="close" onClick={() => { setMode('cancel'); setNotice(''); }}>Cancel</Button>}
            {active && !a.canChange && <p className="small muted">Online changes close {cutoff} hours before. To change this one, call {clinic.phone} or <a className="u-link" href={waLink(`Hello, about booking ${a.ref}`)} target="_blank" rel="noreferrer">WhatsApp us</a></p>}
            {['rejected', 'cancelled'].includes(a.status) && <Button small to={`book-${a.service.slug}`} icon="arrow">Book again</Button>}
            <button className="u-link small" onClick={() => setShowHistory(!showHistory)} aria-expanded={showHistory}>{showHistory ? 'Hide history' : 'Status history'}</button>
          </div>
        )}
        {showHistory && (
          <ol className="timeline">
            {a.history.map((h, i) => <li key={i}><b>{historyLabel(h)}</b><span>{h.by} · {stamp(h.at)}</span>{h.detail && h.action !== 'created' && <small>{h.detail}</small>}</li>)}
          </ol>
        )}
      </div>
    </article>
  );
}

function historyLabel(h) {
  if (h.action === 'created') return h.to === 'pending' ? 'Request sent' : 'Booked';
  if (h.action === 'status') return { confirmed: 'Confirmed', rejected: 'Not accepted', cancelled: 'Cancelled', completed: 'Completed', no_show: 'Marked as missed' }[h.to] || 'Updated';
  return { moved: 'Moved to a new time', reschedule_requested: 'New time requested', reschedule_withdrawn: 'Request withdrawn', reschedule_approved: 'New time approved', reschedule_declined: 'New time declined' }[h.action] || h.action;
}

function Notifications() {
  const { version, refreshUnread } = useSession();
  const list = useData(() => api.notifications(), [version]);
  useEffect(() => {
    if (list.data?.unread) api.readNotifications({ all: true }).then(refreshUnread, () => {});
  }, [list.data]); // eslint-disable-line
  if (list.error) return <div className="notice warn"><Icon name="clock" size={20} /><p>{list.error.message}</p></div>;
  if (!list.data) return <p className="muted">Loading…</p>;
  if (!list.data.notifications.length) return <div className="panel empty-state"><Icon name="mail" size={28} /><h3>No notifications yet</h3><p className="muted">Updates about your appointments appear here.</p></div>;
  return (
    <ul className="notes">
      {list.data.notifications.map((n) => (
        <li key={n.id} className={n.read ? '' : 'unread'}>
          <div><b>{n.title}</b><small>{stamp(n.createdAt)}</small></div>
          <p>{n.body}</p>
        </li>
      ))}
    </ul>
  );
}

function Profile() {
  const { user, setUser } = useSession();
  const [f, setF] = useState({ name: user.name, phone: user.phone || '', dateOfBirth: user.patient?.dateOfBirth || '', gender: user.patient?.gender || 'unspecified', consentContact: user.patient?.consentContact ?? true });
  const [pw, setPw] = useState({ current: '', next: '' });
  const [msg, setMsg] = useState({});
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault(); setMsg({});
    if (f.name.trim().length < 2) return setMsg({ err: 'Please enter your full name.' });
    if (!phoneOk(f.phone)) return setMsg({ err: 'Enter a valid mobile number, e.g. 0300 1234567.' });
    setBusy(true);
    try { setUser(await api.updateMe({ ...f, name: f.name.trim() })); setMsg({ ok: 'Your details are saved.' }); } catch (x) { setMsg({ err: x.message }); } finally { setBusy(false); }
  };
  const change = async (e) => {
    e.preventDefault(); setMsg({});
    if (pw.next.length < 8) return setMsg({ pwErr: 'Use at least 8 characters.' });
    setBusy(true);
    try { await api.changePassword(pw.current, pw.next); setPw({ current: '', next: '' }); setMsg({ pwOk: 'Password changed. Other devices have been signed out.' }); } catch (x) { setMsg({ pwErr: x.message }); } finally { setBusy(false); }
  };
  return (
    <div className="profile-grid">
      <form className="panel form" onSubmit={save}>
        <h3>Your details</h3>
        <label>Full name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" /></label>
        <label>Email<input value={user.email} disabled /></label>
        <label>Mobile number<input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} inputMode="tel" autoComplete="tel" /></label>
        <label>Date of birth<input type="date" value={f.dateOfBirth} onChange={(e) => setF({ ...f, dateOfBirth: e.target.value })} max={ymd(new Date())} /></label>
        <label>Gender<select value={f.gender} onChange={(e) => setF({ ...f, gender: e.target.value })}><option value="unspecified">Prefer not to say</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></select></label>
        <label className="check"><input type="checkbox" checked={f.consentContact} onChange={(e) => setF({ ...f, consentContact: e.target.checked })} /><span>Send me appointment updates by WhatsApp, SMS or email.</span></label>
        {msg.err && <p className="f-error">{msg.err}</p>}
        {msg.ok && <p className="ok small"><Icon name="check" size={18} /> {msg.ok}</p>}
        <Button type="submit" icon="check" disabled={busy}>Save details</Button>
      </form>
      <form className="panel form" onSubmit={change}>
        <h3>Password</h3>
        <label>Current password<input type="password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" /></label>
        <label>New password<input type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" /></label>
        {msg.pwErr && <p className="f-error">{msg.pwErr}</p>}
        {msg.pwOk && <p className="ok small"><Icon name="check" size={18} /> {msg.pwOk}</p>}
        <Button type="submit" icon="check" disabled={busy || !pw.current || !pw.next}>Change password</Button>
        <p className="small muted">To delete your account and personal data, contact the clinic at {clinic.email}.</p>
      </form>
    </div>
  );
}
