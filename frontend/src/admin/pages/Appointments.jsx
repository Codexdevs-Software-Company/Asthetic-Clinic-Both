import { useEffect, useState } from 'react';
import { api } from '../client.js';
import { useDesk, PageHead } from '../App.jsx';
import { Btn, Empty, ErrorNote, Loading, Pill, SOURCE, STATUS, addDays, download, fmtDay, toast, useLoad } from '../ui.jsx';
import { clinicNow, ymd } from '../../booking.js';

const RANGES = { upcoming: 'Upcoming', today: 'Today', week: 'Next 7 days', past30: 'Last 30 days', all: 'All dates', custom: 'Custom' };

export default function Appointments({ arg }) {
  const { version, openBooking } = useDesk();
  const today = ymd(clinicNow());
  const [range, setRange] = useState('upcoming');
  const [custom, setCustom] = useState({ from: today, to: addDays(today, 30) });
  const [status, setStatus] = useState(arg && (STATUS[arg] || arg === 'requests' || arg === 'active') ? arg : '');
  const [doctor, setDoctor] = useState('');
  const doctors = useLoad(() => api.doctors(), []);
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => { const t = setTimeout(() => { setQuery(q.trim()); setPage(1); }, 250); return () => clearTimeout(t); }, [q]);

  const span = { upcoming: [today, ''], today: [today, today], week: [today, addDays(today, 6)], past30: [addDays(today, -30), addDays(today, -1)], all: ['', ''], custom: [custom.from, custom.to] }[range];
  const params = { from: span[0], to: span[1], status, doctor, q: query, page, pageSize: 25 };
  const list = useLoad(() => api.appointments(params), [JSON.stringify(params), version]);
  const pages = list.data ? Math.max(1, Math.ceil(list.data.total / 25)) : 1;

  const exportCsv = async () => {
    try { download(`appointments-${span[0] || 'all'}-${span[1] || 'all'}.csv`, await api.exportCsv({ from: span[0], to: span[1], status, doctor, q: query })); toast('CSV downloaded'); } catch (e) { toast(e.message, 'warn'); }
  };

  return (
    <>
      <PageHead title="Appointments" sub="Search, filter and manage every appointment.">
        <Btn variant="ghost" icon="download" onClick={exportCsv}>Export CSV</Btn>
        <Btn icon="plus" onClick={() => { window.location.hash = 'new'; }}>New booking</Btn>
      </PageHead>

      <div className="filters card">
        <label className="fld fld-search"><span>Search</span><input type="search" placeholder="Patient name, phone, email or BK- reference" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <label className="fld"><span>Dates</span><select value={range} onChange={(e) => { setRange(e.target.value); setPage(1); }}>{Object.entries(RANGES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        {range === 'custom' && <>
          <label className="fld"><span>From</span><input type="date" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} /></label>
          <label className="fld"><span>To</span><input type="date" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} /></label>
        </>}
        <label className="fld"><span>Status</span><select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">Any status</option><option value="requests">Needs a decision</option><option value="active">Active (confirmed + awaiting)</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select></label>
        {doctors.data?.length > 1 && <label className="fld"><span>Doctor</span><select value={doctor} onChange={(e) => { setDoctor(e.target.value); setPage(1); }}><option value="">All doctors</option>{doctors.data.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>}
      </div>

      <section className="card card-flush">
        <ErrorNote error={list.error} onRetry={list.reload} />
        {!list.data ? <Loading /> : !list.data.appointments.length ? <Empty icon="search" title="No appointments match">Try another date range, status or search.</Empty> : (
          <>
            <div className="tbl-wrap">
              <table className="tbl tbl-cards">
                <thead><tr><th>Date</th><th>Time</th><th>Patient</th><th>Treatment</th><th className="hide-sm">Doctor</th><th>Status</th><th className="hide-sm">Source</th><th className="hide-sm">Ref</th></tr></thead>
                <tbody>
                  {list.data.appointments.map((b) => (
                    <tr key={b.ref} onClick={() => openBooking(b.ref)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && openBooking(b.ref)} className={b.date === today ? 'is-today' : ''}>
                      <td className="nowrap c-date">{fmtDay(b.date)}</td>
                      <td className="nowrap num c-time">{b.time}</td>
                      <td className="c-who"><b>{b.name}</b><small>{b.phone}</small></td>
                      <td className="c-what">{b.service.name}{b.visitType === 'video' && <small>Video</small>}</td>
                      <td className="hide-sm">{b.doctor.name}</td>
                      <td className="c-status"><Pill status={b.status} />{b.rescheduleRequest?.status === 'pending' && <small className="flag">Asks to move</small>}</td>
                      <td className="hide-sm">{SOURCE[b.source] || b.source}</td>
                      <td className="mono hide-sm">{b.ref}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <footer className="pager">
              <span className="muted small">{list.data.total} appointment{list.data.total === 1 ? '' : 's'}{list.loading ? ' · updating…' : ''}</span>
              <span>
                <Btn small variant="ghost" icon="arrowL" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Btn>
                <span className="small muted">Page {page} of {pages}</span>
                <Btn small variant="ghost" icon="arrow" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Btn>
              </span>
            </footer>
          </>
        )}
      </section>
    </>
  );
}
