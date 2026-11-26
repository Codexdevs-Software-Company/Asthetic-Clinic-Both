// Patient records: search, add, edit, appointment history, and (admin) erase personal data.
import { useEffect, useState } from 'react';
import { api } from '../client.js';
import { useDesk, PageHead } from '../App.jsx';
import { Btn, Empty, ErrorNote, Field, Icon, Loading, Modal, Pill, SOURCE, fmtDay, fmtStamp, toast, useDebounced, useLoad, waHref } from '../ui.jsx';
import { phoneOk } from '../../booking.js';

export default function Patients({ arg }) {
  return arg && /^[a-f0-9]{24}$/.test(arg) ? <PatientDetail id={arg} /> : <PatientList />;
}

function PatientList() {
  const { version } = useDesk();
  const [q, setQ] = useState('');
  const query = useDebounced(q.trim());
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [query]);
  const list = useLoad(() => api.patients({ q: query, page, pageSize: 25 }), [query, page, version]);
  const [adding, setAdding] = useState(false);
  const pages = list.data ? Math.max(1, Math.ceil(list.data.total / 25)) : 1;
  return (
    <>
      <PageHead title="Patients" sub="Everyone who has booked online, by phone or at the desk.">
        <Btn icon="plus" onClick={() => setAdding(true)}>Add patient</Btn>
      </PageHead>
      <div className="filters card"><label className="fld fld-search"><span>Search</span><input type="search" placeholder="Name, phone or email" value={q} onChange={(e) => setQ(e.target.value)} /></label></div>
      <section className="card card-flush">
        <ErrorNote error={list.error} onRetry={list.reload} />
        {!list.data ? !list.error && <Loading /> : !list.data.patients.length ? <Empty icon="users" title={query ? 'No patients match' : 'No patients yet'}>{query ? 'Try part of the name or the last digits of the phone number.' : 'Patients appear here when they register online or staff add them.'}</Empty> : (
          <>
            <div className="tbl-wrap">
              <table className="tbl tbl-cards">
                <thead><tr><th>Name</th><th>Phone</th><th className="hide-sm">Email</th><th>Next visit</th><th className="hide-sm num">Visits</th><th className="hide-sm">Account</th></tr></thead>
                <tbody>{list.data.patients.map((p) => (
                  <tr key={p.id} tabIndex={0} onClick={() => { window.location.hash = `patients-${p.id}`; }} onKeyDown={(e) => e.key === 'Enter' && (window.location.hash = `patients-${p.id}`)}>
                    <td className="c-who"><b>{p.name}</b></td>
                    <td className="nowrap">{p.phone}</td>
                    <td className="hide-sm">{p.email || '—'}</td>
                    <td className="nowrap">{p.next ? fmtDay(p.next) : '—'}</td>
                    <td className="hide-sm num">{p.visits}</td>
                    <td className="hide-sm">{p.hasAccount ? 'Online' : SOURCE[p.source] || '—'}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            <footer className="pager">
              <span className="muted small">{list.data.total} patient{list.data.total === 1 ? '' : 's'}</span>
              <span>
                <Btn small variant="ghost" icon="arrowL" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Btn>
                <span className="small muted">Page {page} of {pages}</span>
                <Btn small variant="ghost" icon="arrow" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Btn>
              </span>
            </footer>
          </>
        )}
      </section>
      {adding && <PatientModal onClose={() => setAdding(false)} onSaved={(p) => { setAdding(false); window.location.hash = `patients-${p.id}`; }} />}
    </>
  );
}

function PatientDetail({ id }) {
  const { me, version, changed, openBooking } = useDesk();
  const d = useLoad(() => api.patient(id), [id, version]);
  const [editing, setEditing] = useState(false);
  const [erase, setErase] = useState(false);
  const p = d.data?.patient;
  return (
    <>
      <PageHead title={p ? p.name : 'Patient'} sub={p ? `${p.hasAccount ? 'Has an online account' : `Added via ${SOURCE[p.source] || p.source}`} · since ${fmtStamp(p.createdAt)}` : ''}>
        <Btn variant="ghost" icon="arrowL" onClick={() => { window.location.hash = 'patients'; }}>All patients</Btn>
        {p && !p.erased && <Btn icon="plus" onClick={() => { window.location.hash = `new-p${p.id}`; }}>Book appointment</Btn>}
      </PageHead>
      <ErrorNote error={d.error} onRetry={d.reload} />
      {!p ? !d.error && <Loading /> : (
        <div className="cols">
          <section className="card card-flush">
            <header className="card-h pad"><h2>Appointments</h2><span className="muted small">{d.data.appointments.length}</span></header>
            {!d.data.appointments.length ? <Empty title="No appointments yet" /> : (
              <div className="tbl-wrap"><table className="tbl tbl-cards">
                <thead><tr><th>Date</th><th>Time</th><th>Treatment</th><th className="hide-sm">Doctor</th><th>Status</th></tr></thead>
                <tbody>{d.data.appointments.map((a) => (
                  <tr key={a.ref} tabIndex={0} onClick={() => openBooking(a.ref)} onKeyDown={(e) => e.key === 'Enter' && openBooking(a.ref)}>
                    <td className="nowrap">{fmtDay(a.date)}</td><td className="nowrap num">{a.time}</td><td>{a.service.name}</td><td className="hide-sm">{a.doctor.name}</td><td><Pill status={a.status} /></td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
          </section>
          <div className="stack">
            <section className="card">
              <header className="card-h"><h2>Details</h2>{!p.erased && <Btn small variant="ghost" icon="edit" onClick={() => setEditing(true)}>Edit</Btn>}</header>
              <dl className="facts">
                <div><dt>Phone</dt><dd>{p.erased ? '—' : <><a className="u" href={`tel:${p.phone}`}>{p.phone}</a> · <a className="u" href={waHref(p.phone)} target="_blank" rel="noreferrer">WhatsApp</a></>}</dd></div>
                <div><dt>Email</dt><dd>{p.email ? <a className="u" href={`mailto:${p.email}`}>{p.email}</a> : '—'}</dd></div>
                <div><dt>Date of birth</dt><dd>{p.dateOfBirth ? fmtDay(p.dateOfBirth, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}</dd></div>
                <div><dt>Gender</dt><dd>{{ female: 'Female', male: 'Male', other: 'Other' }[p.gender] || '—'}</dd></div>
                <div><dt>Messages</dt><dd>{p.consentContact ? 'Agrees to WhatsApp / SMS / email' : 'No messages'}</dd></div>
                {p.staffNotes && <div><dt>Staff notes</dt><dd>{p.staffNotes}</dd></div>}
              </dl>
            </section>
            {me.role === 'admin' && !p.erased && (
              <section className="card drawer-danger">
                <h2 className="card-title">Privacy</h2>
                <p className="small muted">If the patient asks for their data to be deleted, erase their name and contact details. Appointment times stay in reports. Upcoming appointments must be cancelled first.</p>
                <Btn small variant="danger" icon="trash" onClick={() => setErase(true)}>Erase personal details</Btn>
              </section>
            )}
          </div>
        </div>
      )}
      {editing && <PatientModal patient={p} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); changed(); }} />}
      {erase && (
        <Modal title="Erase personal details?" onClose={() => setErase(false)}>
          <p>This removes {p.name}'s name, phone, email, date of birth and notes{p.hasAccount ? ', and closes their online account' : ''}. It cannot be undone.</p>
          <div className="modal-actions"><Btn variant="ghost" onClick={() => setErase(false)}>Keep</Btn>
            <Btn variant="danger" icon="trash" onClick={async () => { try { await api.erasePatient(p.id); toast('Personal details erased'); setErase(false); changed(); } catch (e) { toast(e.message, 'warn'); } }}>Erase</Btn></div>
        </Modal>
      )}
    </>
  );
}

function PatientModal({ patient, onClose, onSaved }) {
  const [f, setF] = useState({ name: patient?.name || '', phone: patient?.phone || '', email: patient?.email || '', dateOfBirth: patient?.dateOfBirth || '', gender: patient?.gender || 'unspecified', consentContact: patient?.consentContact ?? true, staffNotes: patient?.staffNotes || '', source: 'phone' });
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const errors = { name: f.name.trim().length < 2 ? 'Enter the full name' : '', phone: !phoneOk(f.phone) ? 'Enter a valid mobile number' : '', email: f.email && !/^\S+@\S+\.\S+$/.test(f.email) ? 'Check the email' : '' };
  const submit = async (e) => {
    e.preventDefault(); setTouched(true);
    if (Object.values(errors).some(Boolean)) return;
    setBusy(true);
    const body = { ...f, name: f.name.trim() };
    if (patient) delete body.source;
    try { const p = patient ? await api.updatePatient(patient.id, body) : await api.createPatient(body); toast(patient ? 'Saved' : `${p.name} added`); onSaved(p); } catch (x) { toast(x.message, 'warn'); } finally { setBusy(false); }
  };
  return (
    <Modal title={patient ? 'Edit patient' : 'Add patient'} onClose={onClose} width={560}>
      <form onSubmit={submit} noValidate>
        <div className="fields">
          <Field label="Full name *" error={touched && errors.name}><input value={f.name} onChange={set('name')} autoFocus /></Field>
          <Field label="Mobile number *" error={touched && errors.phone}><input value={f.phone} onChange={set('phone')} inputMode="tel" placeholder="0300 1234567" /></Field>
          <Field label="Email" error={touched && errors.email}><input type="email" value={f.email} onChange={set('email')} /></Field>
          <Field label="Date of birth"><input type="date" value={f.dateOfBirth} onChange={set('dateOfBirth')} /></Field>
          <Field label="Gender"><select value={f.gender} onChange={set('gender')}><option value="unspecified">Not stated</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></select></Field>
          {!patient && <Field label="First contact via"><select value={f.source} onChange={set('source')}><option value="phone">Phone</option><option value="whatsapp">WhatsApp</option><option value="walk-in">Walk-in</option></select></Field>}
          <Field label="Staff notes" hint="Administrative only — keep clinical notes in medical records." wide><textarea rows="2" value={f.staffNotes} onChange={set('staffNotes')} maxLength={2000} /></Field>
        </div>
        <label className="chk"><input type="checkbox" checked={f.consentContact} onChange={set('consentContact')} />Agrees to WhatsApp / SMS / email about appointments</label>
        <div className="modal-actions"><Btn variant="ghost" onClick={onClose}>Cancel</Btn><Btn type="submit" icon="check" disabled={busy}>{patient ? 'Save' : 'Add patient'}</Btn></div>
      </form>
      {!patient && <p className="small muted"><Icon name="shield" size={14} /> If they later register online with the same email and phone, their history joins their account.</p>}
    </Modal>
  );
}
