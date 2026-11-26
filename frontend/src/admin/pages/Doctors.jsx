// Doctors (profiles + weekly hours), treatments and departments.
// Admins manage everything; staff can change doctors' weekly hours.
import { useState } from 'react';
import { api } from '../client.js';
import { useDesk, PageHead } from '../App.jsx';
import { Btn, Empty, ErrorNote, Field, Icon, Loading, Modal, toast, useLoad } from '../ui.jsx';

const TABS = [['', 'Doctors'], ['services', 'Treatments'], ['departments', 'Departments']];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const slugify = (s) => s.toLowerCase().replace(/^dr\.?\s+/, 'dr-').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export default function Doctors({ arg }) {
  const tab = TABS.some(([k]) => k === arg) ? arg : '';
  const { me, version } = useDesk();
  const data = useLoad(async () => { const [doctors, services, departments] = await Promise.all([api.doctors(), api.services(), api.departments()]); return { doctors, services, departments }; }, [version]);
  const admin = me.role === 'admin';
  return (
    <>
      <PageHead title="Doctors & services" sub={admin ? 'Who patients can book, what they offer and when they work.' : 'Doctors’ working hours. Ask an admin to change profiles or treatments.'} />
      <div className="tabs" role="tablist">{TABS.map(([k, l]) => <a key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} href={`#doctors${k ? '-' + k : ''}`}>{l}</a>)}</div>
      <ErrorNote error={data.error} onRetry={data.reload} />
      {!data.data ? !data.error && <Loading /> : (
        <>
          {tab === '' && <DoctorList {...data.data} admin={admin} />}
          {tab === 'services' && <ServiceList {...data.data} admin={admin} />}
          {tab === 'departments' && <DepartmentList {...data.data} admin={admin} />}
        </>
      )}
    </>
  );
}

// ── Doctors ───────────────────────────────────────────────────
function DoctorList({ doctors, services, departments, admin }) {
  const [edit, setEdit] = useState(null);
  const [hours, setHours] = useState(null);
  return (
    <>
      {admin && <div className="row-actions row-actions-start"><Btn icon="plus" onClick={() => setEdit({})}>Add doctor</Btn></div>}
      {!doctors.length ? <section className="card"><Empty icon="user" title="No doctors yet">Add a doctor and their weekly hours so patients can book.</Empty></section> : (
        <div className="doc-cards">
          {doctors.map((d) => (
            <section key={d.id} className={`card doc-admin ${d.active ? '' : 'is-off'}`}>
              <header className="card-h">
                <div><h2>{d.name}</h2><p className="muted small">{[d.title, d.department?.name].filter(Boolean).join(' · ') || 'No title yet'}</p></div>
                <span className="small muted">{!d.active ? 'Inactive' : d.acceptsOnlineBooking ? 'Online booking on' : 'Phone/desk only'}</span>
              </header>
              <ul className="hours-list">
                {d.hours.filter((h) => h.windows.length).map((h) => <li key={h.day}><span>{h.name.slice(0, 3)}</span><span>{h.windows.map((w) => w.label).join(', ')}</span></li>)}
                {!d.weeklyHours.length && <li className="muted">No working hours set — patients cannot book yet.</li>}
              </ul>
              <p className="small muted">{d.offersAllServices ? 'Offers every treatment' : `${d.services.length} treatment${d.services.length === 1 ? '' : 's'}`} · {d.slotStepMinutes}-min slots · {d.bufferMinutes}-min buffer</p>
              <div className="row-actions row-actions-start">
                <Btn small variant="ghost" icon="clock" onClick={() => setHours(d)}>Weekly hours</Btn>
                {admin && <Btn small variant="ghost" icon="edit" onClick={() => setEdit(d)}>Edit profile</Btn>}
                <a className="b b-text b-sm" href={`#schedule-${new Date().toISOString().slice(0, 10)}_${d.id}`}>Schedule</a>
              </div>
            </section>
          ))}
        </div>
      )}
      {edit && <DoctorModal doctor={edit.id ? edit : null} services={services} departments={departments} onClose={() => setEdit(null)} />}
      {hours && <HoursModal doctor={hours} onClose={() => setHours(null)} />}
    </>
  );
}

function DoctorModal({ doctor, services, departments, onClose }) {
  const { changed } = useDesk();
  const [f, setF] = useState({
    name: doctor?.name || '', slug: doctor?.slug || '', title: doctor?.title || '', qualifications: doctor?.qualifications || '', registrationNo: doctor?.registrationNo || '',
    bio: doctor?.bio || '', photoUrl: doctor?.photoUrl || '', department: doctor?.department?.id || '', specialties: (doctor?.specialties || []).join(', '),
    services: doctor ? doctor.services.map((s) => s.id) : [], all: doctor ? doctor.offersAllServices : true,
    acceptsOnlineBooking: doctor?.acceptsOnlineBooking ?? true, active: doctor?.active ?? true, sortOrder: doctor?.sortOrder ?? 0,
  });
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    const body = {
      name: f.name.trim(), slug: f.slug || slugify(f.name), title: f.title, qualifications: f.qualifications, registrationNo: f.registrationNo, bio: f.bio, photoUrl: f.photoUrl,
      department: f.department || null, specialties: f.specialties.split(',').map((s) => s.trim()).filter(Boolean), services: f.all ? [] : f.services,
      acceptsOnlineBooking: f.acceptsOnlineBooking, active: f.active, sortOrder: Number(f.sortOrder) || 0,
    };
    try { await api.saveDoctor(doctor?.id, body); toast(doctor ? 'Doctor saved' : `${body.name} added — now set their weekly hours`); changed(); onClose(); } catch (x) { toast(x.message, 'warn'); } finally { setBusy(false); }
  };
  const remove = async () => { try { await api.deleteDoctor(doctor.id); toast('Doctor removed'); changed(); onClose(); } catch (x) { toast(x.message, 'warn'); setDel(false); } };
  return (
    <Modal title={doctor ? `Edit ${doctor.name}` : 'Add doctor'} onClose={onClose} width={680}>
      <form onSubmit={save}>
        <div className="fields">
          <Field label="Name *"><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value, slug: doctor ? f.slug : slugify(e.target.value) })} required autoFocus /></Field>
          <Field label="Web address" hint={`#doctor-${f.slug || '…'}`}><input value={f.slug} onChange={set('slug')} /></Field>
          <Field label="Title"><input value={f.title} onChange={set('title')} placeholder="e.g. Dermatologist" /></Field>
          <Field label="Department"><select value={f.department} onChange={set('department')}><option value="">—</option>{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
          <Field label="Qualifications"><input value={f.qualifications} onChange={set('qualifications')} /></Field>
          <Field label="Registration no."><input value={f.registrationNo} onChange={set('registrationNo')} placeholder="PMDC Reg. No." /></Field>
          <Field label="Specialties" hint="Comma separated" wide><input value={f.specialties} onChange={set('specialties')} /></Field>
          <Field label="Photo URL" hint="Optional, https://…" wide><input value={f.photoUrl} onChange={set('photoUrl')} /></Field>
          <Field label="Biography" wide><textarea rows="3" value={f.bio} onChange={set('bio')} maxLength={2000} /></Field>
        </div>
        <fieldset className="fld fld-wide svc-pick">
          <span>Treatments offered</span>
          <label className="chk"><input type="checkbox" checked={f.all} onChange={set('all')} />Every treatment</label>
          {!f.all && <div className="chk-grid">{services.filter((s) => s.active).map((s) => (
            <label key={s.id} className="chk"><input type="checkbox" checked={f.services.includes(s.id)} onChange={(e) => setF({ ...f, services: e.target.checked ? [...f.services, s.id] : f.services.filter((x) => x !== s.id) })} />{s.name}</label>
          ))}</div>}
        </fieldset>
        <label className="chk"><input type="checkbox" checked={f.acceptsOnlineBooking} onChange={set('acceptsOnlineBooking')} />Patients can book this doctor online</label>
        <label className="chk"><input type="checkbox" checked={f.active} onChange={set('active')} />Active (shown on the website and bookable)</label>
        <div className="modal-actions">
          {doctor && <Btn variant="text" icon="trash" onClick={() => setDel(true)}>Remove</Btn>}
          <Btn variant="ghost" onClick={onClose}>Cancel</Btn><Btn type="submit" icon="check" disabled={busy || f.name.trim().length < 2}>{doctor ? 'Save' : 'Add doctor'}</Btn>
        </div>
        {del && <div className="note note-warn"><Icon name="trash" size={18} /><p>Remove {doctor.name}? Doctors with appointments can only be made inactive. <button type="button" className="u" onClick={remove}>Remove now</button></p></div>}
      </form>
    </Modal>
  );
}

function HoursModal({ doctor, onClose }) {
  const { changed } = useDesk();
  const [rows, setRows] = useState(DAYS.map((_, day) => doctor.weeklyHours.filter((w) => w.day === day).map((w) => ({ start: w.start, end: w.end }))));
  const [step, setStep] = useState(doctor.slotStepMinutes);
  const [buffer, setBuffer] = useState(doctor.bufferMinutes);
  const [busy, setBusy] = useState(false);
  const setWin = (day, i, k, v) => setRows(rows.map((r, d) => (d === day ? r.map((w, j) => (j === i ? { ...w, [k]: v } : w)) : r)));
  const copyMonday = () => setRows(rows.map((r, d) => (d >= 2 && d <= 5 ? rows[1].map((w) => ({ ...w })) : r)));
  const save = async () => {
    setBusy(true);
    try {
      await api.saveHours(doctor.id, { weeklyHours: rows.flatMap((r, day) => r.map((w) => ({ day, ...w }))), slotStepMinutes: Number(step), bufferMinutes: Number(buffer) });
      toast('Weekly hours saved'); changed(); onClose();
    } catch (x) { toast(x.message, 'warn'); } finally { setBusy(false); }
  };
  return (
    <Modal title={`${doctor.name} · weekly hours`} onClose={onClose} width={640}>
      <p className="small muted">Patients can only book inside these windows. Use Time off for leave and one-off closures.</p>
      <div className="hours-edit">
        {DAYS.map((name, day) => (
          <div key={day} className="he-row">
            <b>{name}</b>
            <div className="he-wins">
              {!rows[day].length && <span className="muted small">Not working</span>}
              {rows[day].map((w, i) => (
                <span key={i} className="he-win">
                  <input type="time" step="300" value={w.start} onChange={(e) => setWin(day, i, 'start', e.target.value)} aria-label={`${name} window ${i + 1} start`} />
                  <span>–</span>
                  <input type="time" step="300" value={w.end} onChange={(e) => setWin(day, i, 'end', e.target.value)} aria-label={`${name} window ${i + 1} end`} />
                  <button type="button" className="icon-btn" onClick={() => setRows(rows.map((r, d) => (d === day ? r.filter((_, j) => j !== i) : r)))} aria-label="Remove window"><Icon name="x" size={16} /></button>
                </span>
              ))}
              <button type="button" className="u small" onClick={() => setRows(rows.map((r, d) => (d === day ? [...r, r.length ? { start: '14:30', end: '19:00' } : { start: '10:00', end: '13:30' }] : r)))}>+ Add hours</button>
            </div>
          </div>
        ))}
      </div>
      <div className="fields">
        <Field label="Start times every"><select value={step} onChange={(e) => setStep(e.target.value)}>{[10, 15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} minutes</option>)}</select></Field>
        <Field label="Gap between patients"><select value={buffer} onChange={(e) => setBuffer(e.target.value)}>{[0, 5, 10, 15, 20, 30].map((m) => <option key={m} value={m}>{m} minutes</option>)}</select></Field>
      </div>
      <div className="modal-actions"><Btn variant="text" onClick={copyMonday}>Copy Monday to Tue–Fri</Btn><Btn variant="ghost" onClick={onClose}>Cancel</Btn><Btn icon="check" disabled={busy} onClick={save}>Save hours</Btn></div>
    </Modal>
  );
}

// ── Treatments ────────────────────────────────────────────────
function ServiceList({ services, departments, admin }) {
  const [edit, setEdit] = useState(null);
  return (
    <>
      {admin && <div className="row-actions row-actions-start"><Btn icon="plus" onClick={() => setEdit({})} disabled={!departments.length}>Add treatment</Btn>{!departments.length && <span className="small muted">Add a department first.</span>}</div>}
      <section className="card card-flush">
        {!services.length ? <Empty title="No treatments yet" /> : (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>Treatment</th><th>Department</th><th className="num">Minutes</th><th className="hide-sm">Notes</th><th>Status</th>{admin && <th />}</tr></thead>
            <tbody>{services.map((s) => (
              <tr key={s.id} className="static"><td><b>{s.name}</b><small className="mono">{s.slug}</small></td><td>{s.department.name}</td><td className="num">{s.duration}</td>
                <td className="hide-sm small">{[s.video && 'Video call', s.consultFirst && 'Consultation first', s.price != null && `Rs ${s.price.toLocaleString()}`].filter(Boolean).join(' · ') || '—'}</td>
                <td>{s.active ? 'Bookable' : <span className="muted">Inactive</span>}</td>
                {admin && <td className="num"><Btn small variant="ghost" icon="edit" onClick={() => setEdit(s)}>Edit</Btn></td>}</tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
      {edit && <ServiceModal service={edit.id ? edit : null} departments={departments} onClose={() => setEdit(null)} />}
    </>
  );
}

function ServiceModal({ service, departments, onClose }) {
  const { changed } = useDesk();
  const [f, setF] = useState({ name: service?.name || '', slug: service?.slug || '', department: service?.department.id || departments[0]?.id, duration: service?.duration || 30, price: service?.price ?? '', description: service?.description || '', video: service?.video || false, consultFirst: service?.consultFirst || false, active: service?.active ?? true, sortOrder: service?.sortOrder ?? 0 });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try { await api.saveService(service?.id, { ...f, name: f.name.trim(), slug: f.slug || slugify(f.name), duration: Number(f.duration), price: f.price === '' ? null : Number(f.price), sortOrder: Number(f.sortOrder) || 0 }); toast('Treatment saved'); changed(); onClose(); } catch (x) { toast(x.message, 'warn'); } finally { setBusy(false); }
  };
  const remove = async () => { try { await api.deleteService(service.id); toast('Treatment removed'); changed(); onClose(); } catch (x) { toast(x.message, 'warn'); } };
  return (
    <Modal title={service ? 'Edit treatment' : 'Add treatment'} onClose={onClose} width={560}>
      <form onSubmit={save}>
        <div className="fields">
          <Field label="Name *" wide><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value, slug: service ? f.slug : slugify(e.target.value) })} required autoFocus /></Field>
          <Field label="Web address" hint="Used in #book-… links"><input value={f.slug} onChange={set('slug')} /></Field>
          <Field label="Department"><select value={f.department} onChange={set('department')}>{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
          <Field label="Length (minutes)"><input type="number" min="5" max="480" step="5" value={f.duration} onChange={set('duration')} /></Field>
          <Field label="Indicative price (Rs)" hint="Leave empty if quoted after consultation"><input type="number" min="0" value={f.price} onChange={set('price')} /></Field>
          <Field label="Short description" wide><input value={f.description} onChange={set('description')} maxLength={300} /></Field>
        </div>
        <label className="chk"><input type="checkbox" checked={f.consultFirst} onChange={set('consultFirst')} />New patients should have a consultation first</label>
        <label className="chk"><input type="checkbox" checked={f.video} onChange={set('video')} />Takes place as a video call</label>
        <label className="chk"><input type="checkbox" checked={f.active} onChange={set('active')} />Bookable</label>
        <div className="modal-actions">{service && <Btn variant="text" icon="trash" onClick={remove}>Remove</Btn>}<Btn variant="ghost" onClick={onClose}>Cancel</Btn><Btn type="submit" icon="check" disabled={busy || f.name.trim().length < 2}>Save</Btn></div>
      </form>
    </Modal>
  );
}

// ── Departments ───────────────────────────────────────────────
function DepartmentList({ departments, admin }) {
  const { changed } = useDesk();
  const [edit, setEdit] = useState(null);
  const remove = async (d) => { try { await api.deleteDepartment(d.id); toast('Department removed'); changed(); } catch (x) { toast(x.message, 'warn'); } };
  return (
    <>
      {admin && <div className="row-actions row-actions-start"><Btn icon="plus" onClick={() => setEdit({})}>Add department</Btn></div>}
      <section className="card card-flush">
        {!departments.length ? <Empty title="No departments yet" /> : (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>Department</th><th className="num">Treatments</th><th className="num">Doctors</th><th>Status</th>{admin && <th />}</tr></thead>
            <tbody>{departments.map((d) => (
              <tr key={d.id} className="static"><td><b>{d.name}</b>{d.description && <small>{d.description}</small>}</td><td className="num">{d.services}</td><td className="num">{d.doctors}</td><td>{d.active ? 'Active' : <span className="muted">Inactive</span>}</td>
                {admin && <td className="num nowrap"><Btn small variant="ghost" icon="edit" onClick={() => setEdit(d)}>Edit</Btn>{!d.services && !d.doctors && <Btn small variant="text" icon="trash" onClick={() => remove(d)}>Remove</Btn>}</td>}</tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
      {edit && <DepartmentModal department={edit.id ? edit : null} onClose={() => setEdit(null)} />}
    </>
  );
}

function DepartmentModal({ department, onClose }) {
  const { changed } = useDesk();
  const [f, setF] = useState({ name: department?.name || '', slug: department?.slug || '', description: department?.description || '', active: department?.active ?? true, sortOrder: department?.sortOrder ?? 0 });
  const save = async (e) => {
    e.preventDefault();
    try { await api.saveDepartment(department?.id, { ...f, name: f.name.trim(), slug: f.slug || slugify(f.name), sortOrder: Number(f.sortOrder) || 0 }); toast('Department saved'); changed(); onClose(); } catch (x) { toast(x.message, 'warn'); }
  };
  return (
    <Modal title={department ? 'Edit department' : 'Add department'} onClose={onClose}>
      <form onSubmit={save}>
        <div className="fields fields-1">
          <Field label="Name *"><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value, slug: department ? f.slug : slugify(e.target.value) })} required autoFocus /></Field>
          <Field label="Description"><input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={300} /></Field>
          <label className="chk"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />Active</label>
        </div>
        <div className="modal-actions"><Btn variant="ghost" onClick={onClose}>Cancel</Btn><Btn type="submit" icon="check" disabled={f.name.trim().length < 2}>Save</Btn></div>
      </form>
    </Modal>
  );
}
