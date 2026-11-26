import { api } from '../client.js';
import { useDesk, PageHead } from '../App.jsx';
import { useState } from 'react';
import { Btn, Empty, ErrorNote, Icon, Loading, Pill, SOURCE, fmtLong, fmtRange, toast, useLoad } from '../ui.jsx';
import { RejectModal } from './Requests.jsx';
import { clinicNow, ymd } from '../../booking.js';

const greet = () => { const h = clinicNow().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

export default function Today() {
  const { me, version, changed, openBooking } = useDesk();
  const today = ymd(clinicNow());
  const stats = useLoad(() => api.stats(), [version]);
  const day = useLoad(async () => {
    const [list, off] = await Promise.all([api.appointments({ from: today, to: today, pageSize: 200 }), api.timeOff({ from: today })]);
    return { bookings: list.appointments.filter((b) => !['cancelled', 'rejected'].includes(b.status)), blocks: off.filter((k) => k.date === today) };
  }, [version, today]);
  const pending = useLoad(() => api.appointments({ status: 'requests', pageSize: 6 }), [version]);
  const inbox = useLoad(() => api.messages('new'), [version]);
  const [reject, setReject] = useState(null);

  const quick = async (b, status, label) => {
    try { await api.updateAppointment(b.ref, { status }); toast(`${b.name}: ${label}`); changed(); } catch (e) { toast(e.message, 'warn'); }
  };
  const nowMin = clinicNow().getHours() * 60 + clinicNow().getMinutes();
  const s = stats.data;

  return (
    <>
      <PageHead title={`${greet()}, ${me.name.split(' ').slice(0, 2).join(' ')}`} sub={fmtLong(today)}>
        <Btn icon="plus" onClick={() => { window.location.hash = 'new'; }}>New booking</Btn>
      </PageHead>

      <section className="tiles">
        <Tile label="Today" value={s?.today.appointments} hint="appointments" href="#schedule" />
        <Tile label="Next 7 days" value={s?.next7Days} hint="booked" href="#appointments" />
        <Tile label="Requests" value={s ? s.pending + s.requests : null} hint={s && s.pending + s.requests ? 'need a decision' : 'all clear'} href="#requests" tone={s && s.pending + s.requests ? 'warn' : ''} />
        <Tile label="New messages" value={s?.newMessages} hint="from the website" href="#inbox" />
      </section>

      <div className="cols">
        <section className="card">
          <header className="card-h"><h2>Today's appointments</h2><a className="u" href="#schedule">Open schedule</a></header>
          <ErrorNote error={day.error} onRetry={day.reload} />
          {!day.data ? <Loading /> : !day.data.bookings.length ? <Empty title="No appointments today">Free consultation times will show on the schedule.</Empty> : (
            <ol className="agenda">
              {day.data.bookings.map((b) => {
                const past = b.end <= nowMin, current = b.start <= nowMin && nowMin < b.end;
                return (
                  <li key={b.ref} className={`${past ? 'past' : ''} ${current ? 'now' : ''}`}>
                    <button className="agenda-main" onClick={() => openBooking(b.ref)}>
                      <span className="agenda-time"><b>{b.time}</b><small>{b.duration} min</small></span>
                      <span className="agenda-who"><b>{b.name}</b><small>{b.service.name}{b.visitType === 'video' ? ' · Video' : ''} · {b.doctor.name} · {SOURCE[b.source]}</small></span>
                      <Pill status={b.status} />
                    </button>
                    <span className="agenda-act">
                      {b.status === 'pending' && <Btn small variant="ghost" icon="check" onClick={() => quick(b, 'confirmed', 'approved')}>Approve</Btn>}
                      {b.status === 'confirmed' && past && <>
                        <Btn small variant="ghost" icon="check" onClick={() => quick(b, 'completed', 'marked completed')}>Done</Btn>
                        <Btn small variant="ghost" icon="ban" onClick={() => quick(b, 'no_show', 'marked no-show')}>No-show</Btn>
                      </>}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
          {day.data?.blocks.length > 0 && <p className="small muted blocked-line"><Icon name="ban" size={16} />Blocked today: {day.data.blocks.map((k) => `${k.doctor ? k.doctor.name : 'Whole clinic'} ${k.start === 0 && k.end === 1440 ? 'all day' : fmtRange(k)}${k.reason ? ` (${k.reason})` : ''}`).join(', ')}</p>}
        </section>

        <div className="stack">
          <section className="card">
            <header className="card-h"><h2>Waiting for you</h2><a className="u" href="#requests">{pending.data?.total > 6 ? `All ${pending.data.total}` : 'Requests'}</a></header>
            {!pending.data ? <Loading /> : !pending.data.appointments.length ? <p className="muted small">Nothing waiting. New online requests appear here the moment patients send them.</p> : (
              <ul className="mini">
                {pending.data.appointments.map((b) => (
                  <li key={b.ref}>
                    <button onClick={() => openBooking(b.ref)}><b>{b.name}</b><small>{b.rescheduleRequest?.status === 'pending' ? 'Asks to move · ' : ''}{b.service.name} · {new Date(b.date + 'T00:00:00Z').toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' })}, {b.time}</small></button>
                    {b.status === 'pending' && b.rescheduleRequest?.status !== 'pending' ? <span className="mini-act"><Btn small variant="ghost" icon="check" onClick={() => quick(b, 'confirmed', 'approved')}>Approve</Btn><Btn small variant="text" onClick={() => setReject(b)}>Reject</Btn></span>
                      : <Btn small variant="ghost" icon="arrow" onClick={() => openBooking(b.ref)}>Review</Btn>}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="card">
            <header className="card-h"><h2>New messages</h2><a className="u" href="#inbox">Inbox</a></header>
            {!inbox.data ? <Loading /> : !inbox.data.length ? <p className="muted small">No new messages.</p> : (
              <ul className="mini">
                {inbox.data.slice(0, 4).map((m) => <li key={m.id}><a href="#inbox"><b>{m.name}</b><small className="clip">{m.message}</small></a></li>)}
              </ul>
            )}
          </section>
        </div>
      </div>
      {reject && <RejectModal a={reject} onClose={() => setReject(null)} onDone={() => { setReject(null); changed(); }} />}
    </>
  );
}

function Tile({ label, value, hint, href, tone }) {
  return <a className={`tile ${tone ? 'tile-' + tone : ''}`} href={href}><span>{label}</span><b>{value ?? '–'}</b><small>{hint}</small></a>;
}
