// Shared HTTP client for the website and the staff dashboard: JSON requests with a bearer token,
// consistent errors, and a live event stream (Server-Sent Events over fetch, so it can carry the token).
//
// API address: VITE_API_URL at build time, e.g. https://api.drmujahid.com. Leave it empty when the API is
// served from the same domain under /api (the Vite dev server proxies /api to localhost:4000).
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message, code, status, details) { super(message); this.code = code; this.status = status; this.details = details; }
}

const qs = (o) => {
  const p = new URLSearchParams();
  Object.entries(o || {}).forEach(([k, v]) => v != null && v !== '' && p.set(k, v));
  const s = p.toString();
  return s ? `?${s}` : '';
};
export { qs };

/**
 * A client with its own token store.
 *   storage: localStorage (patients stay signed in) or sessionStorage (staff: signed out when the tab closes)
 */
export function createHttp({ key, storage }) {
  const store = {
    get: () => { try { return storage.getItem(key); } catch { return null; } },
    set: (t) => { try { if (t) storage.setItem(key, t); else storage.removeItem(key); } catch { /* private mode */ } },
  };
  let onSignedOut = () => {};

  async function request(method, path, body, { raw } = {}) {
    let res;
    const token = store.get();
    try {
      res = await fetch(`${BASE}/api${path}`, {
        method,
        body: body ? JSON.stringify(body) : undefined,
        headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });
    } catch {
      throw new ApiError('We could not reach the clinic system. Check your connection and try again.', 'network', 0);
    }
    if (res.status === 401 && token && !path.startsWith('/auth/login')) { store.set(null); onSignedOut(); }
    if (raw && res.ok) return res.text();
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(data.error?.message || 'Something went wrong. Please try again.', data.error?.code, res.status, data.error?.details);
    return data;
  }

  /** Opens the live event stream; reconnects with back-off. Returns a function that closes it. */
  function live(onEvent) {
    let stopped = false;
    let ctrl = null;
    let wait = 1000;
    const run = async () => {
      while (!stopped) {
        const token = store.get();
        if (!token) return;
        ctrl = new AbortController();
        try {
          const res = await fetch(`${BASE}/api/events`, { headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' }, signal: ctrl.signal });
          if (res.status === 401) { store.set(null); onSignedOut(); return; }
          if (!res.ok || !res.body) throw new Error('stream');
          wait = 1000;
          const reader = res.body.getReader();
          const dec = new TextDecoder();
          let buf = '';
          for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            buf += dec.decode(value, { stream: true });
            let i;
            while ((i = buf.indexOf('\n\n')) >= 0) {
              const frame = buf.slice(0, i); buf = buf.slice(i + 2);
              const ev = /^event: (.+)$/m.exec(frame)?.[1];
              const data = /^data: (.+)$/m.exec(frame)?.[1];
              if (ev && data) { try { onEvent(ev, JSON.parse(data)); } catch { /* ignore a bad frame */ } }
            }
          }
        } catch { /* network drop or abort */ }
        if (stopped) return;
        await new Promise((r) => setTimeout(r, wait));
        wait = Math.min(wait * 2, 30000);
        onEvent('reconnected', {}); // let screens refresh anything missed while offline
      }
    };
    run();
    return () => { stopped = true; ctrl?.abort(); };
  }

  return {
    request,
    live,
    token: store,
    hasSession: () => Boolean(store.get()),
    whenSignedOut: (fn) => { onSignedOut = fn; },
  };
}
