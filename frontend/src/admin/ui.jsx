import { useCallback, useEffect, useRef, useState } from 'react';
import SiteIcon from '../components/Icon.jsx';
import { fmtTime } from '../booking.js';

const EXTRA = {
  home: <><path d="M4 10.5 12 4l8 6.5V20H4z" /><path d="M10 20v-5h4v5" /></>,
  list: <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />,
  inbox: <><path d="M4 13.5 6.5 5h11l2.5 8.5V19H4z" /><path d="M4 13.5h4.5l1.5 2.5h4l1.5-2.5H20" /></>,
  chart: <path d="M4 20h16M7 16v-5M12 16V7M17 16v-8" />,
  users: <><circle cx="9" cy="8.5" r="3.2" /><path d="M3.5 19.5c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" /><path d="M15.5 5.6a3 3 0 0 1 0 5.8M17.5 14.8c1.6.7 2.6 2.2 3 4.7" /></>,
  logout: <><path d="M14 4H6v16h8" /><path d="M10 12h10M16.5 8.5 20 12l-3.5 3.5" /></>,
  ban: <><circle cx="12" cy="12" r="8" /><path d="m6.5 6.5 11 11" /></>,
  download: <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14" />,
  refresh: <path d="M19 12a7 7 0 1 1-2.1-5M19 4.5V9h-4.5" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  edit: <path d="M5 19h3l10-10-3-3L5 16zM13.5 7.5l3 3" />,
  trash: <path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13" />,
  lock: <><rect x="5.5" y="10.5" width="13" height="9.5" rx="2" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></>,
  dot: <circle cx="12" cy="12" r="3" fill="currentColor" />,
  bell: <><path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2h-14l1.5-2Z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></>,
  undo: <path d="M9 7 4.5 11.5 9 16M5 11.5h9a5 5 0 0 1 0 10h-2" />,
};

export function Icon({ name, size = 20, stroke = 1.5, className = '' }) {
  if (!EXTRA[name]) return <SiteIcon name={name} size={size} stroke={stroke} className={className} />;
  return <svg className={`icon ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{EXTRA[name]}</svg>;
}

export function Btn({ children, icon, variant = 'solid', small, ...rest }) {
  return <button type="button" className={`b b-${variant} ${small ? 'b-sm' : ''}`} {...rest}>{icon && <Icon name={icon} size={small ? 16 : 18} />}{children}</button>;
}

export const STATUS = {
  pending: 'Awaiting confirmation', confirmed: 'Confirmed', completed: 'Completed', no_show: 'No-show', cancelled: 'Cancelled', rejected: 'Rejected',
};
export const Pill = ({ status }) => <span className={`pill pill-${status}`}><i />{STATUS[status] || status}</span>;

export const SOURCE = { website: 'Website', phone: 'Phone', whatsapp: 'WhatsApp', 'walk-in': 'Walk-in' };

export function Field({ label, hint, error, children, wide }) {
  return <label className={`fld ${wide ? 'fld-wide' : ''} ${error ? 'fld-err' : ''}`}><span>{label}</span>{children}{error ? <em>{error}</em> : hint && <small>{hint}</small>}</label>;
}

export function Empty({ icon = 'calendar', title, children }) {
  return <div className="empty"><span><Icon name={icon} size={26} /></span><b>{title}</b>{children && <p>{children}</p>}</div>;
}

export const Loading = ({ label = 'Loading…' }) => <div className="loading"><span className="spin" />{label}</div>;
export const ErrorNote = ({ error, onRetry }) => error ? <div className="note note-warn"><Icon name="clock" size={18} /><p>{error.message || String(error)}</p>{onRetry && <Btn small variant="ghost" icon="refresh" onClick={onRetry}>Try again</Btn>}</div> : null;

/** Loads data with { data, error, loading, reload }. */
export function useLoad(fn, deps) {
  const [state, set] = useState({ data: null, error: null, loading: true });
  const seq = useRef(0);
  const run = useCallback(() => {
    const id = ++seq.current;
    set((s) => ({ ...s, loading: true, error: null }));
    Promise.resolve().then(fn).then((data) => id === seq.current && set({ data, error: null, loading: false }), (error) => id === seq.current && set((s) => ({ ...s, error, loading: false })));
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { run(); }, [run]);
  return { ...state, reload: run };
}

// Small toast messages for "Saved", "Booking cancelled" and so on.
let pushToast = () => {};
export const toast = (text, tone = 'ok') => pushToast({ text, tone, id: Math.random() });
export function Toasts() {
  const [list, setList] = useState([]);
  useEffect(() => { pushToast = (t) => { setList((l) => [...l.slice(-3), t]); setTimeout(() => setList((l) => l.filter((x) => x.id !== t.id)), t.tone === 'info' ? 6000 : 3600); }; }, []);
  return <div className="toasts" role="status" aria-live="polite">{list.map((t) => <div key={t.id} className={`toast toast-${t.tone}`}><Icon name={t.tone === 'ok' ? 'check' : t.tone === 'info' ? 'bell' : 'clock'} size={18} />{t.text}</div>)}</div>;
}

/** Free-text search box with a short debounce. */
export function useDebounced(value, ms = 250) {
  const [v, set] = useState(value);
  useEffect(() => { const t = setTimeout(() => set(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export function Modal({ title, onClose, children, width = 460 }) {
  useEffect(() => { const k = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} style={{ maxWidth: width }}>
        <header><h3>{title}</h3><button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" /></button></header>
        {children}
      </div>
    </div>
  );
}

// Dates are clinic-local "YYYY-MM-DD" strings throughout.
export const addDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const asDate = (d) => new Date(d + 'T00:00:00Z');
export const fmtDay = (d, o = { weekday: 'short', day: 'numeric', month: 'short' }) => asDate(d).toLocaleDateString('en-GB', { timeZone: 'UTC', ...o });
export const fmtLong = (d) => fmtDay(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const weekdayOf = (d) => asDate(d).getUTCDay();
export const fmtRange = (b) => `${fmtTime(b.start)} – ${fmtTime(b.end)}`;
export const fmtStamp = (iso) => (iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—');
export { fmtTime };

export function download(name, text, type = 'text/csv') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const waHref = (phone) => `https://wa.me/${String(phone).replace(/\D/g, '').replace(/^0/, '92')}`;
