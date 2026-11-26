// App-wide state for the website: the clinic catalogue (doctors, treatments, rules) from the API,
// the signed-in patient, their unread notifications, and live updates from the clinic.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { go } from './router.jsx';

const Ctx = createContext(null);
export const useSession = () => useContext(Ctx);

export function SessionProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = checking, null = signed out
  const [catalog, setCatalog] = useState(null);
  const [catalogError, setCatalogError] = useState(null);
  const [unread, setUnread] = useState(0);
  const [version, setVersion] = useState(0); // bumps on every live update so open screens reload
  const [flash, setFlash] = useState(null);
  const flashTimer = useRef(null);

  const loadCatalog = useCallback(() => {
    setCatalogError(null);
    api.catalog().then(setCatalog, setCatalogError);
  }, []);
  useEffect(loadCatalog, [loadCatalog]);

  useEffect(() => {
    api.whenSignedOut(() => setUser(null));
    if (!api.hasSession()) { setUser(null); return; }
    api.me().then(setUser, () => setUser(null));
  }, []);

  const refreshUnread = useCallback(() => { api.notifications().then((r) => setUnread(r.unread), () => {}); }, []);

  // Live updates while signed in: the clinic approves, rejects or moves an appointment → the portal updates.
  useEffect(() => {
    if (!user) return undefined;
    refreshUnread();
    return api.live((event, data) => {
      if (event === 'notification') {
        refreshUnread();
        setFlash(data.title);
        clearTimeout(flashTimer.current);
        flashTimer.current = setTimeout(() => setFlash(null), 6000);
      }
      if (event === 'appointment' || event === 'reconnected') setVersion((v) => v + 1);
    });
  }, [user, refreshUnread]);

  const signedIn = (u) => {
    setUser(u);
    const next = sessionStorage.getItem('after-sign-in');
    sessionStorage.removeItem('after-sign-in');
    if (next) go(next);
  };
  const value = {
    user, catalog, catalogError, reloadCatalog: loadCatalog, unread, refreshUnread, version, flash, dismissFlash: () => setFlash(null),
    login: async (email, password) => signedIn(await api.login(email, password)),
    register: async (body) => signedIn(await api.register(body)),
    setUser,
    logout: () => { api.logout(); setUser(null); setUnread(0); go('home'); },
    /** Sends the visitor to sign in, then back to `route`. */
    requireSignIn: (route, mode = 'login') => { sessionStorage.setItem('after-sign-in', route); go(mode); },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
