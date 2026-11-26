// Online booking: Treatment & doctor → Date & time → Confirm (sign in if needed) → Request sent.
// Treatments, doctors and free times come from the clinic API; the request appears in the staff dashboard
// at once, and the patient sees the clinic's decision live in "My appointments".
import { useEffect, useMemo, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Button } from '../components/ui.jsx';
import { waLink } from '../components/Layout.jsx';
import { clinic } from '../config.js';
import { calendarLinks, fmtTime, fromYmd, longDate, ymd } from '../booking.js';
import { api } from '../api.js';
import { useSession } from '../session.jsx';
import { AuthForms } from './Auth.jsx';

const STEPS = ['Treatment', 'Date & time', 'Confirm'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const offers = (doctor, service) => doctor.acceptsOnlineBooking && (doctor.offersAllServices || doctor.services.some((s) => s.id === service.id));

export default function Book({ preset }) {
  const { catalog, catalogError, reloadCatalog, user } = useSession();
  if (catalogError) return <BookShell step={0}><div className="step"><h2>Booking is unavailable</h2><div className="notice warn"><Icon name="clock" size={20} /><p>{catalogError.message}</p></div><div className="step-actions"><a className="btn btn-outline" href={waLink()} target="_blank" rel="noreferrer">WhatsApp us</a><Button onClick={reloadCatalog} icon="arrow">Try again</Button></div></div></BookShell>;
  if (!catalog) return <BookShell step={0}><div className="step"><p className="muted">Loading treatments and doctors…</p></div></BookShell>;
  return <BookFlow catalog={catalog} preset={preset} user={user} />;
}

function BookFlow({ catalog, preset, user }) {
  const { services, doctors, departments, rules } = catalog;
  const inPerson = services.filter((s) => !s.video);
  const videoService = rules.videoConsultations ? services.find((s) => s.video) : null;
  const presetDoctor = preset?.startsWith('with-') ? preset.slice(5) : null;
  const presetService = !presetDoctor && services.find((s) => s.slug === preset) ? preset : null;
  const firstFor = (svc, wanted) => { const list = doctors.filter((d) => offers(d, svc)); return (list.find((d) => d.slug === wanted) || list[0])?.slug || ''; };
  const initialService = presetService || (presetDoctor ? inPerson.find((s) => doctors.find((d) => d.slug === presetDoctor && offers(d, s)))?.slug : null) || inPerson.find((s) => s.slug === 'consultation')?.slug || inPerson[0]?.slug;

  const [step, setStep] = useState(0);
  const [f, setF] = useState(() => ({ service: initialService, doctor: firstFor(services.find((s) => s.slug === initialService) || {}, presetDoctor), visitType: 'in-person', returning: 'new', note: '' }));
  const [date, setDate] = useState(null);
  const [start, setStart] = useState(null);
  const [agree, setAgree] = useState({ policy: false, contact: true });
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const chosen = services.find((s) => s.slug === f.service) || inPerson[0];
  const item = f.visitType === 'video' && videoService ? videoService : chosen;
  const available = doctors.filter((d) => offers(d, item));
  const doctor = available.find((d) => d.slug === f.doctor) || available[0];
  const needsConsult = f.returning === 'new' && chosen?.consultFirst && f.visitType !== 'video';
  useEffect(() => { if (doctor && doctor.slug !== f.doctor) setF((x) => ({ ...x, doctor: doctor.slug })); }, [doctor?.slug]); // eslint-disable-line
  const resetTime = () => { setDate(null); setStart(null); };

  const confirm = async () => {
    setError(''); setSubmitting(true);
    try {
      const a = await api.book({ service: item.slug, doctor: doctor.slug, date: ymd(date), start, visitType: f.visitType, returning: f.returning, note: f.note || undefined, consent: agree });
      setBooking(a); setStep(3); window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      setError(e.message);
      if (['slot_taken', 'day_unavailable'].includes(e.code)) { setStep(1); setStart(null); }
    } finally { setSubmitting(false); }
  };

  return (
    <BookShell step={step}>
      {step === 0 && (
        <div className="step">
          <h2>What would you like to book?</h2>
          {!inPerson.length ? <p className="muted">No treatments are open for online booking right now. Please call {clinic.phone}.</p> : (
            <>
              <div className="form-grid">
                <label className="field"><span className="f-label">Treatment or concern <i>*</i></span>
                  <select value={f.service} onChange={(e) => { setF({ ...f, service: e.target.value, doctor: firstFor(services.find((s) => s.slug === e.target.value), f.doctor) }); resetTime(); }} disabled={f.visitType === 'video'}>
                    {departments.map((d) => {
                      const list = inPerson.filter((s) => s.department.id === d.id);
                      return list.length ? <optgroup key={d.id} label={d.name}>{list.map((s) => <option key={s.slug} value={s.slug}>{s.name} · {s.duration} min</option>)}</optgroup> : null;
                    })}
                  </select>
                </label>
                {videoService && (
                  <Choice label="Visit type" value={f.visitType} onChange={(v) => { setF({ ...f, visitType: v }); resetTime(); }}
                    options={[['in-person', 'In person', 'user'], ['video', 'Video call', 'video']]} />
                )}
              </div>

              <fieldset className="field">
                <legend className="f-label">Doctor</legend>
                {!available.length ? <p className="muted small">No doctor offers this online at the moment. Please call {clinic.phone}.</p> : (
                  <div className="doc-pick">
                    {available.map((d) => (
                      <button type="button" key={d.slug} className={`doc-opt ${doctor?.slug === d.slug ? 'on' : ''}`} aria-pressed={doctor?.slug === d.slug} onClick={() => { setF({ ...f, doctor: d.slug }); resetTime(); }}>
                        <span className="doc-avatar">{initials(d.name)}</span>
                        <span><b>{d.name}</b><small>{d.title || d.department?.name || 'Doctor'}</small></span>
                        {doctor?.slug === d.slug && <Icon name="check" size={18} />}
                      </button>
                    ))}
                  </div>
                )}
              </fieldset>

              <div className="form-grid">
                <Choice label="Have you visited before?" value={f.returning} onChange={(v) => setF({ ...f, returning: v })} options={[['new', 'No, first visit'], ['returning', 'Yes, returning']]} />
              </div>
              {needsConsult && chosen.slug !== 'consultation' && (
                <div className="notice"><Icon name="shield" size={20} /><p>New patients see the doctor for a consultation before this treatment. {services.some((s) => s.slug === 'consultation') && <><button type="button" className="u-link" onClick={() => { setF({ ...f, service: 'consultation', doctor: firstFor(services.find((s) => s.slug === 'consultation'), f.doctor) }); resetTime(); }}>Book a first consultation instead</button>, or continue and the clinic will advise.</>}</p></div>
              )}
              <label className="field"><span className="f-label">Anything you'd like us to know?</span>
                <textarea rows="3" maxLength="500" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
                <span className="f-hint">Optional. Please do not share detailed medical history here.</span></label>
              <div className="step-actions"><span /><Button onClick={() => { setStep(1); window.scrollTo({ top: 0, behavior: 'smooth' }); }} disabled={!doctor}>Continue</Button></div>
            </>
          )}
        </div>
      )}

      {step === 1 && (
        <Schedule item={item} doctor={doctor} windowDays={rules.windowDays} date={date} start={start} setDate={(d) => { setDate(d); setStart(null); }} setStart={setStart} error={error}
          onBack={() => { setStep(0); setError(''); }} onNext={() => { setStep(2); setError(''); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
      )}

      {step === 2 && (
        <div className="step">
          <h2>Confirm your request</h2>
          {error && <div className="notice warn"><Icon name="clock" size={20} /><p>{error}</p></div>}
          <dl className="summary">
            <div><dt>Treatment</dt><dd>{item.name}</dd></div>
            <div><dt>Doctor</dt><dd>{doctor.name}</dd></div>
            <div><dt>Date</dt><dd>{longDate(ymd(date))}</dd></div>
            <div><dt>Time</dt><dd>{fmtTime(start)} {clinic.timeZoneLabel} · {item.duration} min</dd></div>
            <div><dt>{f.visitType === 'video' ? 'Where' : 'Address'}</dt><dd>{f.visitType === 'video' ? 'Video call — link sent before your appointment' : clinic.address}</dd></div>
            {user && <div><dt>Patient</dt><dd>{user.name} · {user.phone} <a href="#account-profile" className="u-link small">Edit</a></dd></div>}
          </dl>
          {!user ? (
            <div className="auth-inline">
              <p className="muted"><Icon name="user" size={18} /> Sign in or create an account to send your request. Your chosen time is kept while you do.</p>
              <AuthForms compact initial="register" />
            </div>
          ) : (
            <>
              <label className="check"><input type="checkbox" checked={agree.policy} onChange={(e) => setAgree({ ...agree, policy: e.target.checked })} />
                <span>I agree to the <a href="#legal-cancellation" className="u-link">cancellation policy</a>. I can cancel or ask to reschedule online up to {rules.cancellationCutoffHours} hours before.</span></label>
              <label className="check"><input type="checkbox" checked={agree.contact} onChange={(e) => setAgree({ ...agree, contact: e.target.checked })} />
                <span>Send me updates about this appointment by WhatsApp, SMS or email.</span></label>
            </>
          )}
          <div className="step-actions">
            <Button variant="text" icon="arrowL" onClick={() => setStep(1)}>Back</Button>
            {user && <Button onClick={confirm} disabled={!agree.policy || submitting} icon="check">{submitting ? 'Sending…' : rules.confirmation === 'pending' ? 'Send request' : 'Confirm booking'}</Button>}
          </div>
        </div>
      )}

      {step === 3 && booking && <Done a={booking} />}
    </BookShell>
  );
}

function BookShell({ step, children }) {
  return (
    <section className="booking">
      <div className="container booking-grid">
        <aside className="booking-side">
          <p className="eyebrow">Online booking</p>
          <h1 className="display lg">Book your visit</h1>
          <p className="lede">Choose a treatment, a doctor and a time. The clinic reviews every request and you will see the confirmation in your account.</p>
          <ol className="stepper">
            {STEPS.map((s, i) => (
              <li key={s} className={i < step ? 'done' : i === step ? 'on' : ''}>
                <span>{i < step ? <Icon name="check" size={16} /> : i + 1}</span>{s}
              </li>
            ))}
          </ol>
          <div className="side-card">
            <p><Icon name="pin" size={18} />{clinic.address}</p>
            <p><Icon name="clock" size={18} />All times are {clinic.timeZoneLabel} (clinic local time)</p>
            <p><Icon name="chat" size={18} />Prefer to talk? <a className="u-link" href={waLink()} target="_blank" rel="noreferrer">WhatsApp us</a></p>
          </div>
        </aside>
        <div className="booking-card">{children}</div>
      </div>
    </section>
  );
}

export const initials = (name) => name.replace(/^Dr\.?\s*/i, '').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

function Choice({ label, value, onChange, options }) {
  return (
    <fieldset className="field">
      <legend className="f-label">{label}</legend>
      <div className="seg">
        {options.map(([v, l, ic]) => (
          <button type="button" key={v} className={value === v ? 'on' : ''} onClick={() => onChange(v)} aria-pressed={value === v}>
            {ic && <Icon name={ic} size={18} />}{l}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Calendar + free times for one doctor and treatment, from the API. Also used to pick a new time in the portal. */
export function Schedule({ item, doctor, windowDays = 60, date, start, setDate, setStart, onBack, onNext, error, title = 'Choose a date and time', nextLabel = 'Continue', busy, backLabel = 'Back', currentRef }) {
  const [avail, setAvail] = useState(null);
  const [first, setFirst] = useState(null);
  const [slotsByDay, setSlotsByDay] = useState({});
  const [loadError, setLoadError] = useState('');
  const { version } = useSession();
  useEffect(() => {
    let live = true;
    setLoadError('');
    api.days(item.slug, doctor.slug).then((r) => {
      if (!live) return;
      setAvail(Object.fromEntries(r.days.map((d) => [d.date, d.available])));
      setFirst(r.days[0]?.date || ymd(new Date()));
    }).catch((e) => live && setLoadError(e.message));
    return () => { live = false; };
  }, [item.slug, doctor.slug, version]);
  const dateKey = date && ymd(date);
  useEffect(() => {
    if (!dateKey) return undefined;
    let live = true;
    api.slots(item.slug, doctor.slug, dateKey).then((s) => live && setSlotsByDay((m) => ({ ...m, [dateKey]: s }))).catch((e) => live && setLoadError(e.message));
    return () => { live = false; };
  }, [item.slug, doctor.slug, dateKey, version]);
  useEffect(() => { if (avail && !date) { const d = Object.keys(avail).find((k) => avail[k]); if (d) setDate(fromYmd(d)); } }, [avail]); // eslint-disable-line

  const firstDay = first ? fromYmd(first) : new Date();
  const lastDay = useMemo(() => { const d = new Date(firstDay); d.setDate(d.getDate() + windowDays); return d; }, [first, windowDays]); // eslint-disable-line
  const [view, setView] = useState(null);
  const v = view || { y: (date || firstDay).getFullYear(), m: (date || firstDay).getMonth() };
  const monthStart = new Date(v.y, v.m, 1);
  const lead = (monthStart.getDay() + 6) % 7; // Monday first
  const count = new Date(v.y, v.m + 1, 0).getDate();
  const canPrev = monthStart > new Date(firstDay.getFullYear(), firstDay.getMonth(), 1);
  const canNext = new Date(v.y, v.m + 1, 1) <= lastDay;
  const slots = date ? slotsByDay[dateKey] ?? null : [];
  const list = slots || [];
  const groups = [['Morning', list.filter((s) => s < 720)], ['Afternoon', list.filter((s) => s >= 720 && s < 1020)], ['Evening', list.filter((s) => s >= 1020)]];

  return (
    <div className="step">
      <h2>{title}</h2>
      <p className="muted">{item.name} · {item.duration} minutes · {doctor.name}</p>
      {(error || loadError) && <div className="notice warn"><Icon name="clock" size={20} /><p>{error || loadError}</p></div>}
      <div className="schedule">
        <div className="calendar">
          <div className="cal-head">
            <button type="button" onClick={() => setView(v.m === 0 ? { y: v.y - 1, m: 11 } : { ...v, m: v.m - 1 })} disabled={!canPrev} aria-label="Previous month"><Icon name="arrowL" size={18} /></button>
            <b>{MONTHS[v.m]} {v.y}</b>
            <button type="button" onClick={() => setView(v.m === 11 ? { y: v.y + 1, m: 0 } : { ...v, m: v.m + 1 })} disabled={!canNext} aria-label="Next month"><Icon name="arrow" size={18} /></button>
          </div>
          <div className="cal-grid">
            {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => <span key={d} className="dow">{d}</span>)}
            {Array.from({ length: lead }).map((_, i) => <span key={'l' + i} />)}
            {Array.from({ length: count }).map((_, i) => {
              const d = new Date(v.y, v.m, i + 1);
              const key = ymd(d);
              const ok = avail?.[key];
              const sel = dateKey === key;
              return (
                <button type="button" key={key} disabled={!ok} className={`${sel ? 'sel' : ''} ${ok ? 'ok' : ''}`} onClick={() => setDate(d)} aria-label={`${d.toDateString()}${ok ? '' : ', unavailable'}`} aria-pressed={sel}>
                  {i + 1}
                </button>
              );
            })}
          </div>
          <p className="small muted"><span className="dot" /> Available &nbsp; Bookings open up to {windowDays} days ahead</p>
        </div>
        <div className="slots">
          <b>{date ? date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) : avail ? 'Select a day' : 'Loading…'}</b>
          {avail && !Object.values(avail).some(Boolean) && <p className="muted">No free times in the next {windowDays} days. Please <a className="u-link" href={waLink()} target="_blank" rel="noreferrer">message us</a>.</p>}
          {date && slots === null && !loadError && <p className="muted">Loading times…</p>}
          {date && slots && !slots.length && <p className="muted">No times left on this day. Please choose another date.</p>}
          {groups.map(([g, gl]) => gl.length > 0 && (
            <div key={g} className="slot-group">
              <span>{g}</span>
              <div>{gl.map((s) => <button type="button" key={s} className={start === s ? 'on' : ''} aria-pressed={start === s} onClick={() => setStart(s)}>{fmtTime(s)}</button>)}</div>
            </div>
          ))}
          {currentRef && <p className="small muted">Your current time stays booked until the clinic approves the new one.</p>}
        </div>
      </div>
      <div className="step-actions">
        <Button variant="text" icon="arrowL" onClick={onBack}>{backLabel}</Button>
        <Button onClick={onNext} disabled={start == null || busy}>{nextLabel}</Button>
      </div>
    </div>
  );
}

function Done({ a }) {
  const { catalog } = useSession();
  const { google, ics } = calendarLinks(a);
  const icsUrl = useMemo(() => URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })), [ics]);
  const pending = a.status === 'pending';
  return (
    <div className="step done">
      <span className="done-mark"><Icon name="check" size={34} /></span>
      <h2>{pending ? 'Request sent' : 'You are booked in'}</h2>
      <p className="lede">{pending ? 'The clinic will review your request shortly. You will see their answer in My appointments as soon as they reply.' : 'Your appointment is confirmed.'}</p>
      <dl className="summary">
        <div><dt>Reference</dt><dd><b>{a.ref}</b></dd></div>
        <div><dt>Status</dt><dd><span className={`status status-${a.status}`}>{pending ? 'Awaiting confirmation' : 'Confirmed'}</span></dd></div>
        <div><dt>Treatment</dt><dd>{a.service.name} with {a.doctor.name}</dd></div>
        <div><dt>When</dt><dd>{longDate(a.date)}, {fmtTime(a.start)} {clinic.timeZoneLabel}</dd></div>
      </dl>
      <div className="done-actions">
        <Button to="account" icon="arrow">My appointments</Button>
        <Button href={google} variant="outline" icon="calendar">Google Calendar</Button>
        <a className="btn btn-outline" href={icsUrl} download={`${a.ref}.ics`}>Apple / Outlook (.ics) <Icon name="calendar" size={18} /></a>
      </div>
      <p className="small muted">We remind you 24 hours and 2 hours before your visit. You can cancel or ask for a new time online up to {catalog.rules.cancellationCutoffHours} hours before.</p>
    </div>
  );
}
