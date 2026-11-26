import { useEffect, useState } from 'react';

// Tiny hash router: #home, #treatments, #treatment-hydrafacial, #book-botox …
// Plain #names work on any static host (and inside embedded previews).
// Swap for react-router if you move to a server with clean URLs.
export function useRoute() {
  const read = () => (window.location.hash.replace(/^#/, '') || 'home');
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => { setRoute(read()); window.scrollTo({ top: 0, behavior: 'instant' }); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export const go = (name) => { window.location.hash = name; };

export function Link({ to, children, className, onClick, ...rest }) {
  return (
    <a href={`#${to}`} className={className} onClick={onClick} {...rest}>
      {children}
    </a>
  );
}
