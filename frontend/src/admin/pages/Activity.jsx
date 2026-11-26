// Activity log (admin): who did what, and when — sign-ins, bookings, approvals, changes to doctors and staff.
import { useEffect, useState } from 'react';
import { api } from '../client.js';
import { useDesk, PageHead } from '../App.jsx';
import { Btn, Empty, ErrorNote, Loading, fmtStamp, useDebounced, useLoad } from '../ui.jsx';

const LABEL = {
  'auth.login': 'Signed in', 'auth.login_failed': 'Failed sign-in', 'auth.register': 'Patient registered', 'auth.password_change': 'Changed password', 'auth.profile_update': 'Updated profile',
  'appointment.create': 'Booked', 'appointment.confirm': 'Approved', 'appointment.reject': 'Rejected', 'appointment.cancel': 'Cancelled', 'appointment.restore': 'Restored',
  'appointment.complete': 'Completed', 'appointment.no_show': 'No-show', 'appointment.move': 'Moved', 'appointment.note': 'Staff note',
  'appointment.reschedule_request': 'Asked to move', 'appointment.reschedule_withdraw': 'Withdrew move request', 'appointment.reschedule_approve': 'Approved move', 'appointment.reschedule_decline': 'Declined move',
  'appointments.export': 'Exported CSV', 'patient.create': 'Added patient', 'patient.update': 'Edited patient', 'patient.erase': 'Erased patient data',
  'doctor.create': 'Added doctor', 'doctor.update': 'Edited doctor', 'doctor.hours': 'Changed hours', 'doctor.delete': 'Removed doctor',
  'service.create': 'Added treatment', 'service.update': 'Edited treatment', 'service.delete': 'Removed treatment',
  'department.create': 'Added department', 'department.update': 'Edited department', 'department.delete': 'Removed department',
  'time_off.create': 'Blocked time', 'time_off.delete': 'Unblocked time', 'user.create': 'Added staff', 'user.update': 'Changed staff account', 'message.create': 'Website message',
};

export default function Activity() {
  const { version, openBooking } = useDesk();
  const [q, setQ] = useState('');
  const query = useDebounced(q.trim());
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [query]);
  const list = useLoad(() => api.activity({ q: query, page, pageSize: 50 }), [query, page, version]);
  const pages = list.data ? Math.max(1, Math.ceil(list.data.total / 50)) : 1;
  return (
    <>
      <PageHead title="Activity log" sub="Every sign-in and change, with who made it. Kept for audits and privacy requests." />
      <div className="filters card"><label className="fld fld-search"><span>Search</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, action (e.g. appointment.reject) or BK- reference" /></label></div>
      <section className="card card-flush">
        <ErrorNote error={list.error} onRetry={list.reload} />
        {!list.data ? !list.error && <Loading /> : !list.data.entries.length ? <Empty icon="shield" title="Nothing found" /> : (
          <>
            <div className="tbl-wrap"><table className="tbl tbl-compact">
              <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Details</th></tr></thead>
              <tbody>{list.data.entries.map((e) => (
                <tr key={e.id} className={e.entity === 'appointment' && e.entityId?.startsWith('BK-') ? '' : 'static'} onClick={() => e.entityId?.startsWith('BK-') && openBooking(e.entityId)}>
                  <td className="nowrap">{fmtStamp(e.at)}</td>
                  <td>{e.actor}<small>{e.role}</small></td>
                  <td className={e.action === 'auth.login_failed' ? 'bad' : ''}>{LABEL[e.action] || e.action}</td>
                  <td className="small">{e.entityId?.startsWith('BK-') && <span className="mono">{e.entityId} </span>}{e.summary}</td>
                </tr>
              ))}</tbody>
            </table></div>
            <footer className="pager">
              <span className="muted small">{list.data.total} entries</span>
              <span>
                <Btn small variant="ghost" icon="arrowL" disabled={page <= 1} onClick={() => setPage(page - 1)}>Newer</Btn>
                <span className="small muted">Page {page} of {pages}</span>
                <Btn small variant="ghost" icon="arrow" disabled={page >= pages} onClick={() => setPage(page + 1)}>Older</Btn>
              </span>
            </footer>
          </>
        )}
      </section>
    </>
  );
}
