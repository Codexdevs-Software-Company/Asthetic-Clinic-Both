import { useEffect, useState } from 'react';
import { api } from '../client.js';
import { useDesk, PageHead } from '../App.jsx';
import { Btn, ErrorNote, Field, Icon, Loading, fmtLong, fmtTime, toast, useDebounced, useLoad } from '../ui.jsx';
import SlotPicker from './SlotPicker.jsx';
import { phoneOk, clinicNow, ymd } from '../../booking.js';

const offers = (d, s) => !d.services.length || d.services.some((x) => x.id === s.id);

export default function NewBooking({ arg }) {
  const { changed, openBooking } = useDesk();
  // #new-<date>_<start>_<doctorId> from the schedule, #new-p<patientId> from a patient record
  const parts = (arg || '').split('_');
  const preDate = parts.find((x) => /^\d{4}-\d{2}-\d{2}$/.test(x));
  const preStart = parts.find((x) => /^\d{1,4}$/.test(x));
  const preDoc = parts.find((x) => /^[a-f0-9]{24}$/.test(x));
  const prePatient = parts.find((x) => /^p[a-f0-9]{24}$/.test(x))?.slice(1);
  const catalog = useLoad(async () => { const [doctors, services] = await Promise.all([api.doctors(), api.services()]); return { doctors: doctors.filter((d) => d.active), services: services.filter((s) => s.active) }; }, []);
  const blank = { mode: 'find', patient: null, name: '', phone: '', email: '', doctor: preDoc || '', service: '', returning: 'new', source: 'phone', status: 'confirmed', note: '', notify: true };
  const [f, setF] = useState(blank);
  const [date, setDate] = useState(preDate || (clinicNow().getHours() >= 18 ? ymd(new Date(clinicNow().getTime() + 864e5)) : ymd(clinicNow())));
  const [start, setStart] = useState(preStart ? Number(preStart) : null);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  // Defaults once the catalogue arrives: first doctor, their shortest consultation.
  useEffect(() => {
    if (!catalog.data) return;
    const doc = catalog.data.doctors.find((d) => d.id === f.doctor) || catalog.data.doctors[0];
    const svc = catalog.data.services.find((s) => s.id === f.service && doc && offers(doc, s)) || catalog.data.services.find((s) => doc && offers(doc, s) && s.slug === 'consultation') || catalog.data.services.find((s) => doc && offers(doc, s));
    setF((x) => ({ ...x, doctor: doc?.id || '', service: svc?.id || '' }));
  }, [catalog.data, f.doctor]); // eslint-disable-line
  useEffect(() => { if (prePatient) api.patient(prePatient).then((r) => setF((x) => ({ ...x, mode: 'find', patient: r.patient, returning: 'returning' })), () => {}); }, [prePatient]);

  const doctor = catalog.data?.doctors.find((d) => d.id === f.doctor);
  const service = catalog.data?.services.find((s) => s.id === f.service);
  const errors = {
    patient: f.mode === 'find' && !f.patient ? 'Find the patient, or add a new one' : '',
    name: f.mode === 'new' && f.name.trim().length < 2 ? 'Enter the patient’s full name' : '',
    phone: f.mode === 'new' && !phoneOk(f.phone) ? 'Enter a valid mobile number, e.g. 0300 1234567' : '',
    email: f.mode === 'new' && f.email && !/^\S+@\S+\.\S+$/.test(f.email) ? 'Check the email address' : '',
    start: start == null ? 'Choose a time' : '',
  };
  const ok = !Object.values(errors).some(Boolean) && doctor && service;

  const submit = async (e) => {
    e.preventDefault(); setTouched(true);
    if (!ok) return;
    setBusy(true);
    try {
      const a = await api.createAppointment({
        ...(f.mode === 'find' ? { patient: f.patient.id } : { newPatient: { name: f.name.trim(), phone: f.phone, email: f.email || undefined } }),
        doctor: f.doctor, service: f.service, date, start, returning: f.returning, note: f.note || undefined, source: f.source, status: f.status, consentContact: f.notify,
      });
      setDone(a); changed(); toast(`Booked ${a.name} · ${a.ref}`);
    } catch (err) { toast(err.message, 'warn'); if (err.code === 'slot_taken') setStart(null); } finally { setBusy(false); }
  };

  if (done) return (
    <>
      <PageHead title="Appointment added" />
      <section className="card success">
        <span className="done-mark"><Icon name="check" size={30} /></span>
        <h2>{done.name} is booked in</h2>
        <p>{done.service.name} with {done.doctor.name} · {fmtLong(done.date)}, {fmtTime(done.start)} · <span className="mono">{done.ref}</span></p>
        <p className="muted small">{f.notify ? 'The patient is being notified.' : 'No message was sent to the patient.'}</p>
        <div className="row-actions">
          <Btn variant="ghost" onClick={() => openBooking(done.ref)} icon="list">Open appointment</Btn>
          <Btn icon="plus" onClick={() => { setDone(null); setF({ ...blank, doctor: f.doctor, service: f.service }); setStart(null); setTouched(false); }}>Add another</Btn>
        </div>
      </section>
    </>
  );

  return (
    <>
      <PageHead title="New booking" sub="For patients who call, message on WhatsApp or walk in. Staff can book inside the online notice period." />
      <ErrorNote error={catalog.error} onRetry={catalog.reload} />
      <form className="form-grid" onSubmit={submit} noValidate>
        <section className="card">
          <h2 className="card-title">Patient</h2>
          <div className="tabs tabs-sm" role="tablist">
            <button type="button" role="tab" aria-selected={f.mode === 'find'} className={f.mode === 'find' ? 'on' : ''} onClick={() => setF({ ...f, mode: 'find' })}>Existing patient</button>
            <button type="button" role="tab" aria-selected={f.mode === 'new'} className={f.mode === 'new' ? 'on' : ''} onClick={() => setF({ ...f, mode: 'new', patient: null })}>New patient</button>
          </div>
          {f.mode === 'find' ? (
            <PatientFinder value={f.patient} onChange={(p) => setF({ ...f, patient: p, returning: p ? 'returning' : f.returning })} error={touched && errors.patient} onNew={(q) => setF({ ...f, mode: 'new', patient: null, ...(/\d{4}/.test(q) ? { phone: q } : { name: q }) })} />
          ) : (
            <div className="fields">
              <Field label="Full name *" error={touched && errors.name}><input value={f.name} onChange={set('name')} autoComplete="off" /></Field>
              <Field label="Mobile number *" error={touched && errors.phone}><input value={f.phone} onChange={set('phone')} inputMode="tel" placeholder="0300 1234567" /></Field>
              <Field label="Email" error={touched && errors.email} hint="Optional"><input value={f.email} onChange={set('email')} type="email" /></Field>
            </div>
          )}
          <div className="fields">
            <Field label="Visited before?"><select value={f.returning} onChange={set('returning')}><option value="new">New patient</option><option value="returning">Returning patient</option></select></Field>
            <Field label="Booked via"><select value={f.source} onChange={set('source')}><option value="phone">Phone</option><option value="whatsapp">WhatsApp</option><option value="walk-in">Walk-in</option></select></Field>
            <Field label="Note" hint="Visible to staff and the patient. No detailed medical history." wide><textarea rows="2" value={f.note} onChange={set('note')} maxLength={500} /></Field>
          </div>
        </section>

        <section className="card">
          <h2 className="card-title">Appointment</h2>
          {!catalog.data ? <Loading /> : !catalog.data.doctors.length ? <p className="muted">Add a doctor under Doctors &amp; services first.</p> : (
            <div className="fields">
              <Field label="Doctor"><select value={f.doctor} onChange={(e) => { setF({ ...f, doctor: e.target.value }); setStart(null); }}>{catalog.data.doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
              <Field label="Treatment">
                <select value={f.service} onChange={(e) => { setF({ ...f, service: e.target.value }); setStart(null); }}>
                  {catalog.data.services.filter((s) => doctor && offers(doctor, s)).map((s) => <option key={s.id} value={s.id}>{s.name} · {s.duration} min{s.video ? ' · video' : ''}</option>)}
                </select>
              </Field>
              <Field label="Date"><input type="date" value={date} min={ymd(clinicNow())} onChange={(e) => { setDate(e.target.value); setStart(null); }} /></Field>
              <Field label="Status"><select value={f.status} onChange={set('status')}><option value="confirmed">Confirmed</option><option value="pending">Awaiting confirmation</option></select></Field>
              <div className="fld fld-wide"><span>Free times · {service?.duration} min</span><SlotPicker service={f.service} doctor={f.doctor} date={date} value={start} onChange={setStart} />{touched && errors.start && <em className="form-err">{errors.start}</em>}</div>
            </div>
          )}
          <label className="chk"><input type="checkbox" checked={f.notify} onChange={set('notify')} />Patient agrees to WhatsApp/SMS/email messages (confirmation and reminders)</label>
          <div className="row-actions">
            <span className="muted small">{start != null ? `${fmtLong(date)}, ${fmtTime(start)}` : 'No time chosen'}</span>
            <Btn type="submit" icon="check" disabled={busy}>{busy ? 'Booking…' : 'Add booking'}</Btn>
          </div>
        </section>
      </form>
    </>
  );
}

/** Search patients by name, phone or email. */
export function PatientFinder({ value, onChange, error, onNew }) {
  const [q, setQ] = useState('');
  const query = useDebounced(q.trim());
  const res = useLoad(() => (query.length >= 2 ? api.patients({ q: query, pageSize: 6 }) : Promise.resolve(null)), [query]);
  if (value) return (
    <div className="picked">
      <span className="avatar">{value.name.slice(0, 1)}</span>
      <span><b>{value.name}</b><small>{value.phone}{value.email ? ` · ${value.email}` : ''}</small></span>
      <Btn small variant="ghost" icon="x" onClick={() => onChange(null)}>Change</Btn>
    </div>
  );
  return (
    <div className="finder">
      <Field label="Find patient" error={error}><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, phone or email" autoComplete="off" /></Field>
      {res.data && (
        <ul className="finder-list">
          {res.data.patients.map((p) => <li key={p.id}><button type="button" onClick={() => onChange(p)}><b>{p.name}</b><small>{p.phone}{p.email ? ` · ${p.email}` : ''} · {p.visits} visit{p.visits === 1 ? '' : 's'}</small></button></li>)}
          {!res.data.patients.length && <li className="muted small">No patient found. <button type="button" className="u" onClick={() => onNew(q.trim())}>Add “{q.trim()}” as a new patient</button></li>}
        </ul>
      )}
    </div>
  );
}
