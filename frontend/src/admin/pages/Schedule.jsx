import { useState } from 'react';
import { api } from '../client.js';
import { useDesk, PageHead } from '../App.jsx';
import { Btn, ErrorNote, Icon, Loading, Pill, addDays, fmtDay, fmtLong, fmtRange, fmtTime, useLoad, weekdayOf } from '../ui.jsx';
import { clinicNow, ymd } from '../../booking.js';

const PX = 1.6; // pixels per minute
const DAY_NOTE = { closed: 'does not work on this day', holiday: 'is closed for a clinic holiday', off: 'is away all day', past: '' };

export default function Schedule({ arg }) {
  const { version, openBooking } = useDesk();
  const today = ymd(clinicNow());
  const [, argDate, argDoc] = /^(\d{4}-\d{2}-\d{2})(?:_([a-f0-9]{24}))?$/.exec(arg || '') || [];
  const date = argDate || today;
  const [doctorId, setDoctorId] = useState(argDoc || '');
  const go = (d, doc = doctorId) => { window.location.hash = `schedule-${d}${doc ? `_${doc}` : ''}`; };
  const monday = addDays(date, -((weekdayOf(date) + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));

  const day = useLoad(() => api.schedule(date, doctorId || undefined), [date, doctorId, version]);
  const doc = day.data?.doctor;
  const counts = useLoad(async () => {
    if (!doc) return {};
    const r = await api.appointments({ from: week[0], to: week[6], doctor: doc.id, pageSize: 200 });
    return r.appointments.filter((b) => !['cancelled', 'rejected'].includes(b.status)).reduce((m, b) => ((m[b.date] = (m[b.date] || 0) + 1), m), {});
  }, [monday, doc?.id, version]);

  const windows = doc?.windows || [];
  const open = day.data?.dayStatus === 'open' || (day.data?.dayStatus === 'past' && windows.length > 0);
  const from = Math.floor(Math.min(...(windows.length ? windows.map((w) => w[0]) : [600])) / 60) * 60;
  const to = Math.ceil(Math.max(...(windows.length ? windows.map((w) => w[1]) : [1140])) / 60) * 60;
  const hours = Array.from({ length: (to - from) / 60 + 1 }, (_, i) => from + i * 60);
  const closedBands = windows.length ? [[from, windows[0][0]], ...windows.slice(1).map((w, i) => [windows[i][1], w[0]]), [windows.at(-1)[1], to]].filter(([a, b]) => b > a) : [];
  const now = clinicNow(), nowMin = now.getHours() * 60 + now.getMinutes();
  const worksOn = (d) => doc && doc.weeklyHours.some((w) => w.day === weekdayOf(d));

  return (
    <>
      <PageHead title="Schedule" sub={`${fmtLong(date)}${doc ? ` · ${doc.name}` : ''}`}>
        {day.data?.doctors.length > 1 && (
          <select className="date-in" value={doc?.id || ''} onChange={(e) => { setDoctorId(e.target.value); go(date, e.target.value); }} aria-label="Doctor">
            {day.data.doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        )}
        <div className="seg-nav">
          <button className="icon-btn" onClick={() => go(addDays(date, -7))} aria-label="Previous week"><Icon name="arrowL" size={18} /></button>
          <Btn small variant="ghost" onClick={() => go(today)} disabled={date === today}>Today</Btn>
          <button className="icon-btn" onClick={() => go(addDays(date, 7))} aria-label="Next week"><Icon name="arrow" size={18} /></button>
        </div>
        <input type="date" className="date-in" value={date} onChange={(e) => e.target.value && go(e.target.value)} aria-label="Go to date" />
        <Btn icon="plus" onClick={() => { window.location.hash = 'new'; }}>New booking</Btn>
      </PageHead>

      <div className="week">
        {week.map((d) => (
          <button key={d} className={`${d === date ? 'on' : ''} ${d === today ? 'is-today' : ''} ${doc && !worksOn(d) ? 'closed' : ''}`} onClick={() => go(d)}>
            <span>{fmtDay(d, { weekday: 'short' })}</span><b>{fmtDay(d, { day: 'numeric' })}</b>
            <small>{doc && !worksOn(d) ? 'Off' : counts.data ? `${counts.data[d] || 0} booked` : '·'}</small>
          </button>
        ))}
      </div>

      <div className="cols cols-wide">
        <section className="card day-card">
          <ErrorNote error={day.error} onRetry={day.reload} />
          {!day.data ? !day.error && <Loading /> : !doc ? <p className="muted">Add a doctor under Doctors &amp; services to start taking appointments.</p> : (
            <>
              {!open && <div className="note"><Icon name="clock" size={18} /><p>{doc.name} {DAY_NOTE[day.data.dayStatus] || 'is not available'}. Online booking is off for this day.</p></div>}
              <div className="grid-day" style={{ height: (to - from) * PX }}>
                {hours.map((h) => <div key={h} className="hr" style={{ top: (h - from) * PX }}><span>{fmtTime(h).replace(':00', '')}</span></div>)}
                {closedBands.map(([a, b]) => <div key={a} className="band band-closed" style={{ top: (a - from) * PX, height: (b - a) * PX }}><span>Not working</span></div>)}
                {day.data.timeOff.map((k) => <div key={k.id} className="band band-block" style={{ top: (Math.max(k.start, from) - from) * PX, height: Math.max(0, Math.min(k.end, to) - Math.max(k.start, from)) * PX }}><span><Icon name="ban" size={14} />{k.reason || 'Blocked'}{k.clinicWide ? ' · whole clinic' : ''}</span></div>)}
                {date === today && nowMin > from && nowMin < to && <div className="now-line" style={{ top: (nowMin - from) * PX }}><i /></div>}
                {day.data.appointments.map((b) => (
                  <button key={b.ref} className={`evt evt-${b.status} ${b.end - b.start < 30 ? 'evt-short' : ''}`} style={{ top: (b.start - from) * PX + 1, height: Math.max((b.end - b.start) * PX - 2, 20) }} onClick={() => openBooking(b.ref)}>
                    <b>{b.name}</b><span>{fmtRange(b)} · {b.service.name}{b.visitType === 'video' ? ' · Video' : ''}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </section>

        <div className="stack">
          <section className="card">
            <header className="card-h"><h2>Day summary</h2></header>
            {day.data && (
              <dl className="facts">
                <div><dt>Appointments</dt><dd>{day.data.appointments.length}</dd></div>
                <div><dt>Awaiting confirmation</dt><dd>{day.data.appointments.filter((b) => b.status === 'pending').length}</dd></div>
                <div><dt>Working hours</dt><dd>{windows.length ? windows.map(([a, b]) => `${fmtTime(a)} – ${fmtTime(b)}`).join(', ') : 'Not working'}</dd></div>
                {day.data.free && <div><dt>Free {day.data.free.service.duration}-min slots</dt><dd>{day.data.free.slots.length}</dd></div>}
              </dl>
            )}
          </section>
          {day.data?.free && doc && (
            <section className="card">
              <header className="card-h"><h2>Free {day.data.free.service.name.toLowerCase()} times</h2></header>
              {day.data.free.slots.length ? (
                <div className="chips">{day.data.free.slots.map((s) => <a key={s.start} className="chip" href={`#new-${date}_${s.start}_${doc.id}`}>{s.time}</a>)}</div>
              ) : <p className="muted small">No free times left.</p>}
              <p className="small muted">Tap a time to book it for a patient on the phone or at the desk.</p>
            </section>
          )}
          <section className="card">
            <header className="card-h"><h2>Key</h2></header>
            <ul className="key">{['confirmed', 'pending', 'completed', 'no_show'].map((s) => <li key={s}><Pill status={s} /></li>)}<li><span className="key-block" />Blocked time</li></ul>
          </section>
        </div>
      </div>
    </>
  );
}
