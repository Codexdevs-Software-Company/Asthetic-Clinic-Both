import { useState } from 'react';
import { api } from '../client.js';
import { useDesk, PageHead } from '../App.jsx';
import { Btn, ErrorNote, Field, Loading, SOURCE, STATUS, addDays, download, fmtDay, toast, useLoad } from '../ui.jsx';
import { clinicNow, ymd } from '../../booking.js';

export default function Reports() {
  const { version } = useDesk();
  const today = ymd(clinicNow());
  const s = useLoad(() => api.stats(), [version]);
  const [range, setRange] = useState({ from: addDays(today, -30), to: today });
  const d = s.data;

  const last30 = d ? Object.fromEntries(d.last30Days.map((x) => [x.status, x.n])) : {};
  const seen = (last30.completed || 0) + (last30.no_show || 0);
  const exportCsv = async () => { try { download(`appointments-${range.from}-${range.to}.csv`, await api.exportCsv(range)); toast('CSV downloaded'); } catch (e) { toast(e.message, 'warn'); } };

  return (
    <>
      <PageHead title="Reports" sub="How the clinic's bookings are going. Figures exclude cancelled bookings unless stated." />
      <ErrorNote error={s.error} onRetry={s.reload} />
      {!d ? <Loading /> : (
        <>
          <section className="tiles">
            <div className="tile"><span>Completed · last 30 days</span><b>{last30.completed || 0}</b><small>appointments seen</small></div>
            <div className="tile"><span>No-show rate · last 30 days</span><b>{seen ? Math.round(((last30.no_show || 0) / seen) * 100) : 0}%</b><small>{last30.no_show || 0} of {seen} due</small></div>
            <div className="tile"><span>Cancelled · last 30 days</span><b>{last30.cancelled || 0}</b><small>by patients or the clinic{last30.rejected ? ` · ${last30.rejected} rejected` : ''}</small></div>
            <div className="tile"><span>Booked ahead</span><b>{d.next7Days}</b><small>in the next 7 days</small></div>
          </section>

          <section className="card">
            <header className="card-h"><div><h2>Appointments per day</h2><p className="muted small">Last 30 days and the next 14 days</p></div>
              <ul className="legend"><li><i className="sw sw-past" />Past</li><li><i className="sw sw-future" />Booked ahead</li></ul></header>
            <DayBars data={d.byDay} today={today} />
          </section>

          <div className="cols cols-even">
            <section className="card">
              <header className="card-h"><h2>Top treatments</h2><span className="muted small">last 90 days</span></header>
              <HBars rows={d.topServices.map((x) => [x.name, x.n])} />
            </section>
            <section className="card">
              <header className="card-h"><h2>Appointments by doctor</h2><span className="muted small">last 30 + next 30 days</span></header>
              <HBars rows={d.byDoctor.map((x) => [x.name, x.n])} />
            </section>
            <section className="card">
              <header className="card-h"><h2>How patients book</h2><span className="muted small">last 90 days</span></header>
              <HBars rows={[...d.bySource].sort((a, b) => b.n - a.n).map((x) => [SOURCE[x.source] || x.source, x.n])} />
            </section>
            <section className="card">
              <header className="card-h"><h2>Outcomes</h2><span className="muted small">last 30 days, incl. cancelled</span></header>
              <HBars rows={['completed', 'confirmed', 'pending', 'no_show', 'cancelled', 'rejected'].filter((k) => last30[k]).map((k) => [STATUS[k], last30[k]])} />
            </section>
            <section className="card">
              <header className="card-h"><h2>Export appointments</h2></header>
              <p className="muted small">A spreadsheet of every appointment in the range, with patient contact details. Store it securely.</p>
              <div className="fields">
                <Field label="From"><input type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></Field>
                <Field label="To"><input type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></Field>
              </div>
              <div className="row-actions"><span /><Btn icon="download" onClick={exportCsv}>Download CSV</Btn></div>
            </section>
          </div>

          <details className="card table-view">
            <summary>Show the daily figures as a table</summary>
            <table className="tbl tbl-compact"><thead><tr><th>Date</th><th className="num">Appointments</th></tr></thead>
              <tbody>{d.byDay.map((x) => <tr key={x.date}><td>{fmtDay(x.date)}</td><td className="num">{x.n}</td></tr>)}</tbody></table>
          </details>
        </>
      )}
    </>
  );
}

/** One bar per day; past days evergreen, future days a lighter step of the same hue. */
function DayBars({ data, today }) {
  const [hover, setHover] = useState(null);
  const days = Array.from({ length: 44 }, (_, i) => addDays(today, i - 29));
  const by = Object.fromEntries(data.map((x) => [x.date, x.n]));
  const top = Math.max(4, ...data.map((x) => x.n));
  const max = top % 2 ? top + 1 : top;
  const ticks = [0, Math.ceil(max / 2), max];
  return (
    <div className="daybars">
      <div className="db-y">{ticks.map((t) => <span key={t} style={{ bottom: `${(t / max) * 100}%` }}>{t}</span>)}</div>
      <div className="db-plot" onMouseLeave={() => setHover(null)}>
        <div className="db-bars">
          {ticks.slice(1).map((t) => <i key={t} className="db-grid" style={{ bottom: `${(t / max) * 100}%` }} />)}
          {days.map((d) => {
            const n = by[d] || 0;
            return (
              <button key={d} type="button" className={`db-col ${d > today ? 'future' : ''} ${d === today ? 'today' : ''}`} onMouseEnter={() => setHover(d)} onFocus={() => setHover(d)} aria-label={`${fmtDay(d)}: ${n} appointments`}>
                <span className="db-bar" style={{ height: n ? `${(n / max) * 100}%` : 0 }} />
                {hover === d && <span className="db-tip"><b>{n}</b> {n === 1 ? 'appointment' : 'appointments'}<small>{fmtDay(d)}{d === today ? ' · today' : ''}</small></span>}
              </button>
            );
          })}
        </div>
        <div className="db-x"><span>{fmtDay(days[0], { day: 'numeric', month: 'short' })}</span><span style={{ position: 'absolute', left: `${((29 + 0.5) / 44) * 100}%`, transform: 'translateX(-50%)' }}>Today</span><span>{fmtDay(days.at(-1), { day: 'numeric', month: 'short' })}</span></div>
      </div>
    </div>
  );
}

function HBars({ rows }) {
  if (!rows.length) return <p className="muted small">No data yet.</p>;
  const max = Math.max(...rows.map((r) => r[1]));
  return <ul className="hbars">{rows.map(([label, n]) => <li key={label} title={`${label}: ${n}`}><span className="hb-label">{label}</span><span className="hb-track"><span className="hb-bar" style={{ width: `${(n / max) * 100}%` }} /></span><b>{n}</b></li>)}</ul>;
}
