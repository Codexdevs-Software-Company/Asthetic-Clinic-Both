// Requests: everything waiting for a staff decision — new online requests (approve / reject) and
// patients' requests to move an appointment (approve / decline). Updates live as patients book.
import { useState } from 'react';
import { api } from '../client.js';
import { useDesk, PageHead } from '../App.jsx';
import { Btn, Empty, ErrorNote, Icon, Loading, Modal, Pill, SOURCE, fmtDay, fmtLong, fmtStamp, fmtTime, toast, useLoad } from '../ui.jsx';

export default function Requests() {
  const { version, changed, openBooking } = useDesk();
  const list = useLoad(() => api.appointments({ status: 'requests', pageSize: 100 }), [version]);
  const [reject, setReject] = useState(null);
  const [busy, setBusy] = useState(null);

  const run = async (a, fn, done) => {
    setBusy(a.ref);
    try { await fn(); toast(done); changed(); } catch (e) { toast(e.message, 'warn'); } finally { setBusy(null); }
  };
  const rows = list.data?.appointments || [];
  const fresh = rows.filter((a) => a.status === 'pending');
  const moves = rows.filter((a) => a.rescheduleRequest?.status === 'pending');

  return (
    <>
      <PageHead title="Requests" sub="Online requests waiting for a decision. Patients see your answer immediately in their account." />
      <ErrorNote error={list.error} onRetry={list.reload} />
      {!list.data ? <Loading /> : !rows.length ? <section className="card"><Empty icon="check" title="All caught up">New online requests and reschedule requests will appear here the moment patients send them.</Empty></section> : (
        <div className="stack">
          {fresh.length > 0 && (
            <section className="card card-flush">
              <header className="card-h pad"><h2>New appointment requests <span className="muted">· {fresh.length}</span></h2></header>
              <ul className="reqs">
                {fresh.map((a) => (
                  <li key={a.ref}>
                    <button className="req-main" onClick={() => openBooking(a.ref)}>
                      <span className="req-when"><b>{fmtDay(a.date)}</b><small>{a.time} · {a.duration} min</small></span>
                      <span className="req-who"><b>{a.name}</b><small>{a.service.name} · {a.doctor.name}{a.visitType === 'video' ? ' · Video' : ''}</small>{a.note && <small className="clip">“{a.note}”</small>}</span>
                      <span className="req-meta"><small>{SOURCE[a.source]} · {a.returning ? 'Returning' : 'New patient'}</small><small>Sent {fmtStamp(a.createdAt)}</small></span>
                    </button>
                    <span className="req-act">
                      <Btn small icon="check" disabled={busy === a.ref} onClick={() => run(a, () => api.updateAppointment(a.ref, { status: 'confirmed' }), `${a.name}: approved`)}>Approve</Btn>
                      <Btn small variant="ghost" icon="x" disabled={busy === a.ref} onClick={() => setReject(a)}>Reject</Btn>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {moves.length > 0 && (
            <section className="card card-flush">
              <header className="card-h pad"><h2>Requests to move an appointment <span className="muted">· {moves.length}</span></h2></header>
              <ul className="reqs">
                {moves.map((a) => (
                  <li key={a.ref}>
                    <button className="req-main" onClick={() => openBooking(a.ref)}>
                      <span className="req-when"><b className="strike">{fmtDay(a.date)}, {a.time}</b><small><Icon name="arrow" size={14} /> {fmtDay(a.rescheduleRequest.date)}, {fmtTime(a.rescheduleRequest.start)}</small></span>
                      <span className="req-who"><b>{a.name}</b><small>{a.service.name} · {a.doctor.name}</small>{a.rescheduleRequest.reason && <small className="clip">“{a.rescheduleRequest.reason}”</small>}</span>
                      <span className="req-meta"><Pill status={a.status} /><small>Asked {fmtStamp(a.rescheduleRequest.requestedAt)}</small></span>
                    </button>
                    <span className="req-act">
                      <Btn small icon="check" disabled={busy === a.ref} onClick={() => run(a, () => api.decideRequest(a.ref, { decision: 'approve' }), `${a.name}: moved to ${fmtLong(a.rescheduleRequest.date)}`)}>Approve move</Btn>
                      <Btn small variant="ghost" icon="x" disabled={busy === a.ref} onClick={() => run(a, () => api.decideRequest(a.ref, { decision: 'decline' }), `${a.name}: kept at the original time`)}>Decline</Btn>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
      {reject && <RejectModal a={reject} onClose={() => setReject(null)} onDone={() => { setReject(null); changed(); }} />}
    </>
  );
}

export function RejectModal({ a, onClose, onDone }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try { await api.updateAppointment(a.ref, { status: 'rejected', reason: reason.trim() }); toast(`${a.name}: request rejected`); onDone(); } catch (e) { toast(e.message, 'warn'); } finally { setBusy(false); }
  };
  return (
    <Modal title="Reject this request?" onClose={onClose}>
      <p>{a.name} · {a.service.name} with {a.doctor.name} · {fmtLong(a.date)}, {a.time}</p>
      <label className="fld"><span>Reason for the patient *</span><input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="e.g. Please book a first consultation before this treatment" autoFocus /></label>
      <p className="small muted">The patient sees this in their account{a.consentContact ? ' and gets a message' : ''}. The time becomes free again.</p>
      <div className="modal-actions"><Btn variant="ghost" onClick={onClose}>Back</Btn><Btn variant="danger" icon="x" disabled={busy || reason.trim().length < 3} onClick={submit}>Reject request</Btn></div>
    </Modal>
  );
}
