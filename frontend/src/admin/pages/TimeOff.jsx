import { useState } from 'react';
import { api } from '../client.js';
import { useDesk, PageHead } from '../App.jsx';
import { Btn, Empty, ErrorNote, Field, Icon, Loading, Modal, fmtLong, fmtRange, toast, useLoad } from '../ui.jsx';
import { clinicNow, ymd, fmtTime } from '../../booking.js';

const TIMES = Array.from({ length: 27 }, (_, i) => 480 + i * 30); // 8:00 AM – 9:00 PM

export default function TimeOff() {
  const { version, changed, openBooking } = useDesk();
  const today = ymd(clinicNow());
  const list = useLoad(() => api.timeOff({ from: today }), [version]);
  const doctors = useLoad(() => api.doctors(), []);
  const [f, setF] = useState({ doctor: '', date: today, toDate: '', allDay: true, start: 600, end: 780, reason: '' });
  const [busy, setBusy] = useState(false);
  const [affected, setAffected] = useState(null);
  const [del, setDel] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (!f.allDay && f.end <= f.start) return toast('End time must be after the start', 'warn');
    setBusy(true);
    try {
      const r = await api.addTimeOff({ doctor: f.doctor || null, date: f.date, toDate: f.toDate && f.toDate > f.date ? f.toDate : undefined, start: f.allDay ? 0 : Number(f.start), end: f.allDay ? 1440 : Number(f.end), reason: f.reason || undefined });
      toast(`${r.created} day${r.created === 1 ? '' : 's'} blocked. Online booking is closed for that time.`); changed(); setF({ ...f, reason: '', toDate: '' });
      if (r.affected.length) setAffected(r.affected);
    } catch (err) { toast(err.message, 'warn'); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHead title="Time off" sub="Block hours or days for a doctor’s leave, or close the whole clinic for holidays. Patients cannot book blocked time." />
      <div className="cols">
        <section className="card">
          <header className="card-h"><h2>Upcoming blocked time</h2></header>
          <ErrorNote error={list.error} onRetry={list.reload} />
          {!list.data ? <Loading /> : !list.data.length ? <Empty icon="ban" title="Nothing blocked">The full opening hours are bookable.</Empty> : (
            <ul className="rows">
              {list.data.map((k) => (
                <li key={k.id}>
                  <span className="row-ic"><Icon name="ban" size={18} /></span>
                  <span className="row-main"><b>{fmtLong(k.date)}</b><small>{k.doctor ? k.doctor.name : 'Whole clinic'} · {k.start === 0 && k.end === 1440 ? 'All day' : fmtRange(k)}{k.reason ? ` · ${k.reason}` : ''}</small></span>
                  <Btn small variant="ghost" icon="trash" onClick={() => setDel(k)}>Remove</Btn>
                </li>
              ))}
            </ul>
          )}
        </section>
        <form className="card" onSubmit={submit}>
          <h2 className="card-title">Block time</h2>
          <div className="fields fields-1">
            <Field label="Who"><select value={f.doctor} onChange={(e) => setF({ ...f, doctor: e.target.value })}><option value="">Whole clinic (closure, holiday)</option>{(doctors.data || []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
            <div className="fields">
              <Field label="From"><input type="date" value={f.date} min={today} onChange={(e) => setF({ ...f, date: e.target.value })} required /></Field>
              <Field label="Until" hint="Optional, for several days"><input type="date" value={f.toDate} min={f.date} onChange={(e) => setF({ ...f, toDate: e.target.value })} /></Field>
            </div>
            <label className="chk"><input type="checkbox" checked={f.allDay} onChange={(e) => setF({ ...f, allDay: e.target.checked })} />Whole day{f.toDate > f.date ? 's' : ''}</label>
            {!f.allDay && (
              <div className="fields">
                <Field label="From"><select value={f.start} onChange={(e) => setF({ ...f, start: Number(e.target.value) })}>{TIMES.map((t) => <option key={t} value={t}>{fmtTime(t)}</option>)}</select></Field>
                <Field label="To"><select value={f.end} onChange={(e) => setF({ ...f, end: Number(e.target.value) })}>{TIMES.map((t) => <option key={t} value={t}>{fmtTime(t)}</option>)}</select></Field>
              </div>
            )}
            <Field label="Reason" hint="Staff only, e.g. Annual leave"><input value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} maxLength={200} /></Field>
          </div>
          <div className="row-actions"><span /><Btn type="submit" icon="ban" disabled={busy}>{busy ? 'Saving…' : 'Block time'}</Btn></div>
          <p className="small muted">Bookings already in that time are kept. You will see which ones to move or cancel.</p>
        </form>
      </div>
      {affected && (
        <Modal title="These bookings fall in the blocked time" onClose={() => setAffected(null)}>
          <p className="muted small">They are still booked. Move or cancel each one and the patient will be told.</p>
          <ul className="rows">{affected.map((a) => <li key={a.ref}><span className="row-main"><b>{a.name}</b><small>{fmtLong(a.date)}, {a.time} · {a.doctor} · {a.ref}</small></span><Btn small variant="ghost" onClick={() => { setAffected(null); openBooking(a.ref); }}>Open</Btn></li>)}</ul>
        </Modal>
      )}
      {del && (
        <Modal title="Remove this block?" onClose={() => setDel(null)}>
          <p>{del.doctor ? del.doctor.name : 'Whole clinic'} · {fmtLong(del.date)} · {del.start === 0 && del.end === 1440 ? 'All day' : fmtRange(del)}. The time becomes bookable online again.</p>
          <div className="modal-actions"><Btn variant="ghost" onClick={() => setDel(null)}>Keep</Btn><Btn variant="danger" icon="trash" onClick={async () => { try { await api.deleteTimeOff(del.id); toast('Block removed'); setDel(null); changed(); } catch (e) { toast(e.message, 'warn'); } }}>Remove</Btn></div>
        </Modal>
      )}
    </>
  );
}
