import { useEffect, useState } from 'react';
import { api } from '../client.js';
import { useDesk } from '../App.jsx';
import { Btn, ErrorNote, Icon, Loading, Modal, Pill, SOURCE, fmtLong, fmtRange, fmtStamp, fmtTime, toast, useLoad, waHref } from '../ui.jsx';
import SlotPicker from './SlotPicker.jsx';
import { RejectModal } from './Requests.jsx';
import { clinicNow, ymd } from '../../booking.js';

const ACTION = { created: 'Booked', status: 'Status changed', moved: 'Moved', note: 'Staff note saved', reschedule_requested: 'Patient asked to move', reschedule_withdrawn: 'Patient withdrew move request', reschedule_approved: 'Move approved', reschedule_declined: 'Move declined' };
const KIND = { request_received: 'Request received', booking_confirmed: 'Confirmation', confirmed_by_clinic: 'Approved by clinic', rejected: 'Rejected', cancelled_by_clinic: 'Cancelled by clinic', cancelled_by_patient: 'Cancellation receipt', rescheduled: 'Moved', reschedule_approved: 'Move approved', reschedule_declined: 'Move declined', reminder_24h: '24-hour reminder', reminder_2h: '2-hour reminder' };
const CHANNEL = { 'in-app': 'In the patient’s account', whatsapp: 'WhatsApp', email: 'Email', log: 'Log' };

export default function BookingDrawer({ refId, onClose }) {
  const { version, changed } = useDesk();
  const d = useLoad(() => api.appointment(refId), [refId, version]);
  const [note, setNote] = useState('');
  const [modal, setModal] = useState(null); // cancel | move | reject | decline
  const [busy, setBusy] = useState(false);
  const b = d.data?.appointment;
  useEffect(() => { if (b) setNote(b.staffNote || ''); }, [b?.staffNote, b?.ref]); // eslint-disable-line
  useEffect(() => { const k = (e) => e.key === 'Escape' && !modal && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [modal, onClose]);

  const act = async (fn, done) => {
    setBusy(true);
    try { await fn(); toast(done); setModal(null); changed(); } catch (e) { toast(e.message, 'warn'); } finally { setBusy(false); }
  };
  const update = (patch, done) => act(() => api.updateAppointment(refId, patch), done);
  const active = b && ['pending', 'confirmed'].includes(b.status);
  const now = clinicNow();
  const started = b && (b.date < ymd(now) || (b.date === ymd(now) && b.start <= now.getHours() * 60 + now.getMinutes()));
  const req = b?.rescheduleRequest;

  return (
    <div className="overlay overlay-side" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Appointment details">
        <header className="drawer-h">
          <div><span className="mono small muted">{refId}</span>{b && <h2>{b.name}</h2>}</div>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        </header>
        <ErrorNote error={d.error} onRetry={d.reload} />
        {!b ? !d.error && <Loading /> : (
          <div className="drawer-body">
            <div className="drawer-status"><Pill status={b.status} />{b.statusReason && <span className="small muted">Reason: {b.statusReason}</span>}</div>

            {req?.status === 'pending' && active && (
              <div className="note note-warn req-box">
                <Icon name="calendar" size={18} />
                <div>
                  <p><b>Patient asks to move to {fmtLong(req.date)}, {fmtTime(req.start)}.</b>{req.reason && <> “{req.reason}”</>}</p>
                  <p className="small muted">That time is held until you decide.</p>
                  <div className="row-actions row-actions-start">
                    <Btn small icon="check" disabled={busy} onClick={() => act(() => api.decideRequest(b.ref, { decision: 'approve' }), 'Moved to the requested time')}>Approve move</Btn>
                    <Btn small variant="ghost" icon="x" disabled={busy} onClick={() => setModal('decline')}>Decline</Btn>
                  </div>
                </div>
              </div>
            )}

            <dl className="facts">
              <div><dt>When</dt><dd>{fmtLong(b.date)}<br />{fmtRange(b)} · {b.duration} min</dd></div>
              <div><dt>Treatment</dt><dd>{b.service.name}{b.visitType === 'video' ? ' (video call)' : ''}</dd></div>
              <div><dt>Doctor</dt><dd>{b.doctor.name}</dd></div>
              <div><dt>Patient</dt><dd>{b.patient.erased ? '[erased]' : <a className="u" href={`#patients-${b.patient.id}`} onClick={onClose}>{b.name}</a>} · {b.returning ? 'Returning' : 'New'}{b.patient.hasAccount ? ' · has online account' : ''}</dd></div>
              <div><dt>Phone</dt><dd>{b.patient.erased || !b.phone ? '—' : <><a className="u" href={`tel:${b.phone.replace(/\s/g, '')}`}>{b.phone}</a> · <a className="u" href={waHref(b.phone)} target="_blank" rel="noreferrer">WhatsApp</a></>}</dd></div>
              {b.email && <div><dt>Email</dt><dd><a className="u" href={`mailto:${b.email}`}>{b.email}</a></dd></div>}
              <div><dt>Source</dt><dd>{SOURCE[b.source] || b.source}{b.consentContact ? '' : ' · no messages'} · created {fmtStamp(b.createdAt)}</dd></div>
              {b.note && <div><dt>Patient note</dt><dd>{b.note}</dd></div>}
            </dl>

            <div className="drawer-actions">
              {b.status === 'pending' && <Btn icon="check" disabled={busy} onClick={() => update({ status: 'confirmed' }, 'Appointment approved')}>Approve</Btn>}
              {b.status === 'pending' && <Btn variant="ghost" icon="x" disabled={busy} onClick={() => setModal('reject')}>Reject</Btn>}
              {b.status === 'confirmed' && started && <Btn icon="check" disabled={busy} onClick={() => update({ status: 'completed' }, 'Marked completed')}>Completed</Btn>}
              {b.status === 'confirmed' && started && <Btn variant="ghost" icon="ban" disabled={busy} onClick={() => update({ status: 'no_show' }, 'Marked no-show')}>No-show</Btn>}
              {active && <Btn variant="ghost" icon="calendar" onClick={() => setModal('move')}>Reschedule</Btn>}
              {active && <Btn variant="danger" icon="x" onClick={() => setModal('cancel')}>Cancel</Btn>}
              {b.status === 'completed' && <Btn variant="ghost" icon="ban" disabled={busy} onClick={() => update({ status: 'no_show', notifyPatient: false }, 'Changed to no-show')}>Change to no-show</Btn>}
              {b.status === 'no_show' && <Btn variant="ghost" icon="check" disabled={busy} onClick={() => update({ status: 'completed', notifyPatient: false }, 'Changed to completed')}>Change to completed</Btn>}
              {b.status === 'cancelled' && !started && <Btn variant="ghost" icon="refresh" disabled={busy} onClick={() => update({ status: 'confirmed' }, 'Appointment restored')}>Restore as confirmed</Btn>}
              {['cancelled', 'rejected'].includes(b.status) && started && <span className="small muted">This appointment was {b.status} and its time has passed.</span>}
            </div>

            <section className="drawer-sec">
              <h3>Staff note</h3>
              <textarea rows="3" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Visible to staff only. Keep clinical notes in the clinic's medical records." maxLength={1000} />
              <Btn small variant="ghost" icon="check" disabled={busy || note === (b.staffNote || '')} onClick={() => update({ staffNote: note }, 'Note saved')}>Save note</Btn>
            </section>

            <section className="drawer-sec">
              <h3>Messages to the patient</h3>
              {d.data.notifications.length ? <ul className="log">{d.data.notifications.map((n, i) => (
                <li key={i}><span>{KIND[n.type] || n.type}</span><small>{fmtStamp(n.at)} · {n.deliveries.length ? n.deliveries.map((x) => `${CHANNEL[x.channel] || x.channel}${x.status !== 'sent' ? ` (${x.status})` : ''}`).join(', ') : 'saved — patient has no online account'}</small></li>
              ))}</ul> : <p className="muted small">None yet.</p>}
            </section>
            <section className="drawer-sec">
              <h3>History</h3>
              <ul className="log">{b.history.map((h, i) => (
                <li key={i}><span>{ACTION[h.action] || h.action}{h.from || h.to ? ` · ${(h.from || '').replace('_', '-')}${h.from ? ' → ' : ''}${(h.to || '').replace('_', '-')}` : ''}</span><small>{h.by}{h.role && h.role !== 'system' ? ` (${h.role})` : ''} · {fmtStamp(h.at)}{h.detail ? ` · ${h.detail}` : ''}</small></li>
              ))}</ul>
            </section>
          </div>
        )}
      </aside>
      {modal === 'cancel' && <CancelModal b={b} busy={busy} onClose={() => setModal(null)} onConfirm={(reason, notify) => update({ status: 'cancelled', reason: reason || undefined, notifyPatient: notify }, 'Appointment cancelled')} />}
      {modal === 'move' && <MoveModal b={b} busy={busy} onClose={() => setModal(null)} onConfirm={(date, start, notify, reason) => update({ date, start, notifyPatient: notify, reason: reason || undefined }, 'Appointment moved')} />}
      {modal === 'reject' && <RejectModal a={b} onClose={() => setModal(null)} onDone={() => { setModal(null); changed(); }} />}
      {modal === 'decline' && <DeclineModal b={b} busy={busy} onClose={() => setModal(null)} onConfirm={(response) => act(() => api.decideRequest(b.ref, { decision: 'decline', response: response || undefined }), 'Request declined; original time kept')} />}
    </div>
  );
}

function CancelModal({ b, busy, onClose, onConfirm }) {
  const [reason, setReason] = useState('');
  const [notify, setNotify] = useState(true);
  return (
    <Modal title="Cancel this appointment?" onClose={onClose}>
      <p>{b.name} · {b.service.name} · {fmtLong(b.date)}, {b.time}</p>
      <label className="fld"><span>Reason (shown to the patient)</span><input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="e.g. Patient called to cancel" /></label>
      <label className="chk"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />Notify the patient{b.consentContact ? '' : ' (in their account only — no message consent)'}</label>
      <div className="modal-actions"><Btn variant="ghost" onClick={onClose}>Keep appointment</Btn><Btn variant="danger" icon="x" disabled={busy} onClick={() => onConfirm(reason, notify)}>Cancel appointment</Btn></div>
    </Modal>
  );
}

function DeclineModal({ b, busy, onClose, onConfirm }) {
  const [response, setResponse] = useState('');
  return (
    <Modal title="Decline the new time?" onClose={onClose}>
      <p>{b.name} keeps {fmtLong(b.date)}, {b.time}.</p>
      <label className="fld"><span>Message to the patient (optional)</span><input value={response} onChange={(e) => setResponse(e.target.value)} maxLength={300} placeholder="e.g. That afternoon is fully booked — please call us" /></label>
      <div className="modal-actions"><Btn variant="ghost" onClick={onClose}>Back</Btn><Btn variant="danger" icon="x" disabled={busy} onClick={() => onConfirm(response)}>Decline request</Btn></div>
    </Modal>
  );
}

function MoveModal({ b, busy, onClose, onConfirm }) {
  const [date, setDate] = useState(b.date);
  const [start, setStart] = useState(null);
  const [reason, setReason] = useState('');
  const [notify, setNotify] = useState(true);
  return (
    <Modal title="Reschedule appointment" onClose={onClose} width={540}>
      <p className="muted small">Now: {fmtLong(b.date)}, {b.time} · {b.duration} min with {b.doctor.name}</p>
      <label className="fld"><span>New date</span><input type="date" value={date} min={ymd(clinicNow())} onChange={(e) => { setDate(e.target.value); setStart(null); }} /></label>
      <div className="fld"><span>Free times with {b.doctor.name}</span><SlotPicker service={b.service.id} doctor={b.doctor.id} date={date} value={start} onChange={setStart} excludeRef={b.ref} /></div>
      <label className="fld"><span>Reason (shown to the patient, optional)</span><input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="e.g. Doctor called away" /></label>
      <label className="chk"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />Tell the patient about the new time</label>
      <div className="modal-actions"><Btn variant="ghost" onClick={onClose}>Back</Btn><Btn icon="check" disabled={busy || start == null || (date === b.date && start === b.start)} onClick={() => onConfirm(date, start, notify, reason)}>Move appointment</Btn></div>
    </Modal>
  );
}
