import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, whenSignedOut } from './client.js';
import { clinic } from '../config.js';
import { Icon, Toasts, Loading, Modal, Btn, fmtStamp, toast } from './ui.jsx';
import Login from './pages/Login.jsx';
import Today from './pages/Today.jsx';
import Requests from './pages/Requests.jsx';
import Schedule from './pages/Schedule.jsx';
import Appointments from './pages/Appointments.jsx';
import Patients from './pages/Patients.jsx';
import NewBooking from './pages/NewBooking.jsx';
import Doctors from './pages/Doctors.jsx';
import TimeOff from './pages/TimeOff.jsx';
import Inbox from './pages/Inbox.jsx';
import Reports from './pages/Reports.jsx';
import Activity from './pages/Activity.jsx';
import Staff from './pages/Staff.jsx';
import BookingDrawer from './pages/BookingDrawer.jsx';

const Ctx = createContext(null);
export const useDesk = () => useContext(Ctx);

const NAV = [
  ['today', 'Today', 'home'],
  ['requests', 'Requests', 'bell'],
  ['schedule', 'Schedule', 'calendar'],
  ['appointments', 'Appointments', 'list'],
  ['patients', 'Patients', 'users'],
  ['new', 'New booking', 'plus'],
  ['doctors', 'Doctors & services', 'plan'],
  ['time-off', 'Time off', 'ban'],
  ['inbox', 'Messages', 'inbox'],
  ['reports', 'Reports', 'chart'],
  ['activity', 'Activity log', 'shield', 'admin'],
  ['staff', 'Staff & account', 'user'],
];
const PAGES = { today: Today, requests: Requests, schedule: Schedule, appointments: Appointments, patients: Patients, new: NewBooking, doctors: Doctors, 'time-off': TimeOff, inbox: Inbox, reports: Reports, activity: Activity, staff: Staff };

function useHash() {
  const read = () => window.location.hash.replace(/^#/, '') || 'today';
  const [h, set] = useState(read);
  useEffect(() => { const on = () => set(read()); window.addEventListener('hashchange', on); return () => window.removeEventListener('hashchange', on); }, []);
  return h;
}

export default function App() {
  const [me, setMe] = useState(undefined); // undefined = checking, null = signed out
  const [drawer, setDrawer] = useState(null);
  const [version, setVersion] = useState(0);
  const [menu, setMenu] = useState(false);
  const [counts, setCounts] = useState({ messages: 0, requests: 0, unread: 0 });
  const [feed, setFeed] = useState(false);
  const [live, setLive] = useState(false);
  const hash = useHash();
  const [route, arg] = (() => { const k = Object.keys(PAGES).sort((a, b) => b.length - a.length).find((p) => hash === p || hash.startsWith(p + '-')); return k ? [k, hash.slice(k.length + 1) || null] : ['today', null]; })();

  useEffect(() => {
    whenSignedOut(() => setMe(null));
    if (!api.hasSession()) { setMe(null); return; }
    api.me().then((u) => setMe(u.role === 'patient' ? null : u), () => setMe(null));
  }, []);

  // Live updates: any change by a patient or another staff member refreshes the open screens.
  const debounce = useRef(null);
  const changed = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    if (!me) return undefined;
    const stop = api.live((event, data) => {
      if (event === 'ready') setLive(true);
      if (event === 'reconnected') setLive(false);
      if (event === 'notification') toast(data.title, 'info');
      if (['appointment', 'notification', 'message', 'schedule', 'catalog', 'reconnected'].includes(event)) {
        clearTimeout(debounce.current);
        debounce.current = setTimeout(changed, 250);
      }
    });
    return () => { stop(); setLive(false); };
  }, [me, changed]);
  useEffect(() => {
    if (!me) return;
    Promise.all([api.stats(), api.notifications()]).then(([s, n]) => setCounts({ messages: s.newMessages, requests: s.pending + s.requests, unread: n.unread }), () => {});
  }, [me, version]);
  useEffect(() => { setMenu(false); window.scrollTo(0, 0); }, [hash]);
  useEffect(() => { document.title = `${NAV.find((n) => n[0] === route)?.[1] || 'Staff'} · ${clinic.shortName} staff`; }, [route]);

  const signOut = () => { api.logout(); setMe(null); window.location.hash = ''; };

  if (me === undefined) return <div className="boot"><Loading /></div>;
  if (!me) return <><Login onSignedIn={(a) => { setMe(a); setVersion((v) => v + 1); }} /><Toasts /></>;

  const nav = NAV.filter((n) => !n[3] || n[3] === me.role);
  const Page = PAGES[route] && (!NAV.find((n) => n[0] === route)?.[3] || NAV.find((n) => n[0] === route)[3] === me.role) ? PAGES[route] : Today;
  const badge = { inbox: counts.messages, requests: counts.requests };
  return (
    <Ctx.Provider value={{ me, version, changed, openBooking: setDrawer }}>
      <div className={`adm ${menu ? 'menu-open' : ''}`}>
        <aside className="side">
          <a className="side-brand" href="#today">
            <span className="mark">M</span>
            <span><b>{clinic.shortName}</b><small>Staff dashboard</small></span>
          </a>
          <button className="icon-btn side-bell" onClick={() => setFeed(true)} aria-label={`Notifications${counts.unread ? `, ${counts.unread} unread` : ''}`}>
            <Icon name="bell" />{counts.unread > 0 && <span className="dot-count">{counts.unread > 9 ? '9+' : counts.unread}</span>}
          </button>
          <button className="icon-btn side-toggle" onClick={() => setMenu(!menu)} aria-label="Menu" aria-expanded={menu}><Icon name={menu ? 'x' : 'menu'} /></button>
          <nav>
            {nav.map(([id, label, icon]) => (
              <a key={id} href={`#${id}`} className={route === id ? 'on' : ''} aria-current={route === id ? 'page' : undefined}>
                <Icon name={icon} size={19} />{label}
                {badge[id] > 0 && <span className="badge">{badge[id]}</span>}
              </a>
            ))}
          </nav>
          <div className="side-foot">
            <p className={`live ${live ? 'on' : ''}`}><i />{live ? 'Live updates on' : 'Connecting…'}</p>
            <div className="who"><span className="avatar">{me.name.replace(/^Dr\.?\s*/, '').slice(0, 1)}</span><span><b>{me.name}</b><small>{me.role === 'admin' ? 'Admin' : 'Staff'}</small></span></div>
            <button className="side-out" onClick={signOut}><Icon name="logout" size={18} />Sign out</button>
            {import.meta.env.VITE_SITE_URL !== 'none' && <a className="side-site" href={import.meta.env.VITE_SITE_URL || './index.html'} target="_blank" rel="noreferrer">Open website <Icon name="arrow" size={14} /></a>}
          </div>
        </aside>
        <main className="main" id="main">
          <Page arg={arg} key={route} />
        </main>
      </div>
      {drawer && <BookingDrawer refId={drawer} onClose={() => setDrawer(null)} />}
      {feed && <Feed onClose={() => setFeed(false)} onOpen={(ref) => { setFeed(false); if (ref) setDrawer(ref); }} />}
      <Toasts />
    </Ctx.Provider>
  );
}

/** The shared staff notification feed: new requests, cancellations, reschedule requests, messages. */
function Feed({ onClose, onOpen }) {
  const { version, changed } = useDesk();
  const [data, setData] = useState(null);
  useEffect(() => { api.notifications().then(setData, (e) => toast(e.message, 'warn')); }, [version]);
  const readAll = async () => { await api.readNotifications({ all: true }); changed(); };
  return (
    <Modal title="Notifications" onClose={onClose} width={520}>
      {!data ? <Loading /> : !data.notifications.length ? <p className="muted">Nothing yet. New online requests and patient changes appear here.</p> : (
        <ul className="feed">
          {data.notifications.map((n) => (
            <li key={n.id} className={n.read ? '' : 'unread'}>
              <button onClick={async () => { if (!n.read) await api.readNotifications({ ids: [n.id] }); changed(); onOpen(n.ref); }}>
                <b>{n.title}</b><small>{fmtStamp(n.createdAt)}</small><p>{n.body}</p>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="modal-actions">{data?.unread > 0 && <Btn variant="ghost" icon="check" onClick={readAll}>Mark all read</Btn>}<Btn onClick={onClose}>Close</Btn></div>
    </Modal>
  );
}

export function PageHead({ title, sub, children }) {
  return <header className="ph"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{children && <div className="ph-actions">{children}</div>}</header>;
}
