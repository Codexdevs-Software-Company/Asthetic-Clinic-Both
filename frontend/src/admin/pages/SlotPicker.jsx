import { api } from '../client.js';
import { Loading, useLoad } from '../ui.jsx';

/** Free times for a doctor + treatment on a date (staff rules: no notice period). */
export default function SlotPicker({ service, doctor, date, value, onChange, excludeRef }) {
  const slots = useLoad(() => (date && service && doctor ? api.availability(service, doctor, date, excludeRef) : Promise.resolve([])), [service, doctor, date, excludeRef]);
  if (!doctor || !service) return <p className="muted small">Choose a doctor and treatment first.</p>;
  if (!date) return <p className="muted small">Choose a date first.</p>;
  if (slots.loading && !slots.data) return <Loading label="Finding free times…" />;
  if (slots.error) return <p className="form-err">{slots.error.message}</p>;
  const list = slots.data || [];
  if (!list.length) return <p className="muted small">No free times on this day. The doctor may not work that day, or it is fully booked or blocked.</p>;
  return (
    <div className="chips" role="radiogroup" aria-label="Free times">
      {list.map((s) => <button type="button" key={s.start} role="radio" aria-checked={value === s.start} className={`chip ${value === s.start ? 'on' : ''}`} onClick={() => onChange(s.start)}>{s.time}</button>)}
    </div>
  );
}
