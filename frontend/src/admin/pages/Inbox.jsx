import { useEffect, useState } from 'react';
import { api } from '../client.js';
import { useDesk, PageHead } from '../App.jsx';
import { Btn, Empty, ErrorNote, Icon, Loading, fmtStamp, toast, useLoad, waHref } from '../ui.jsx';

const TABS = [['all', 'Inbox'], ['new', 'Unread'], ['archived', 'Archived']];

export default function Inbox() {
  const { version, changed } = useDesk();
  const [tab, setTab] = useState('all');
  const [sel, setSel] = useState(null);
  const list = useLoad(() => api.messages(tab), [tab, version]);
  const msg = list.data?.find((m) => m.id === sel) || null;
  useEffect(() => { if (list.data && !msg && list.data[0] && window.innerWidth > 900) setSel(list.data[0].id); }, [list.data]); // eslint-disable-line

  const mark = async (m, status, text) => { try { await api.updateMessage(m.id, status); if (text) toast(text); changed(); } catch (e) { toast(e.message, 'warn'); } };
  const open = (m) => { setSel(m.id); if (m.status === 'new') mark(m, 'read'); };

  return (
    <>
      <PageHead title="Inbox" sub="Messages from the website contact form. Reply by phone or WhatsApp." />
      <div className="tabs" role="tablist">{TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setSel(null); }}>{l}</button>)}</div>
      <div className="inbox">
        <section className="card card-flush inbox-list">
          <ErrorNote error={list.error} onRetry={list.reload} />
          {!list.data ? <Loading /> : !list.data.length ? <Empty icon="inbox" title="No messages here" /> : (
            <ul>{list.data.map((m) => (
              <li key={m.id}><button className={`${sel === m.id ? 'on' : ''} ${m.status === 'new' ? 'unread' : ''}`} onClick={() => open(m)}>
                <span><b>{m.name}</b><small>{fmtStamp(m.createdAt)}</small></span><p>{m.message}</p>
              </button></li>
            ))}</ul>
          )}
        </section>
        <section className={`card inbox-read ${msg ? 'has' : ''}`}>
          {!msg ? <Empty icon="mail" title="Select a message" /> : (
            <>
              <button className="u inbox-back" onClick={() => setSel(null)}><Icon name="arrowL" size={16} />All messages</button>
              <header className="card-h"><div><h2>{msg.name}</h2><p className="muted small">{fmtStamp(msg.createdAt)} · {msg.phone}{msg.email ? ` · ${msg.email}` : ''}</p></div></header>
              <p className="inbox-body">{msg.message}</p>
              <div className="row-actions row-actions-start">
                <a className="b b-solid" href={waHref(msg.phone)} target="_blank" rel="noreferrer"><Icon name="chat" size={18} />Reply on WhatsApp</a>
                <a className="b b-ghost" href={`tel:${msg.phone.replace(/\s/g, '')}`}><Icon name="phone" size={18} />Call</a>
                {msg.email && <a className="b b-ghost" href={`mailto:${msg.email}`}><Icon name="mail" size={18} />Email</a>}
                {msg.status !== 'archived' ? <Btn variant="ghost" icon="check" onClick={() => { mark(msg, 'archived', 'Archived'); setSel(null); }}>Archive</Btn> : <Btn variant="ghost" icon="refresh" onClick={() => { mark(msg, 'read', 'Moved to inbox'); setSel(null); }}>Move to inbox</Btn>}
                {msg.status === 'read' && <Btn variant="text" onClick={() => mark(msg, 'new')}>Mark unread</Btn>}
              </div>
            </>
          )}
        </section>
      </div>
    </>
  );
}
