import { useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { Link } from '../router.jsx';

export function Eyebrow({ children, light }) {
  return <p className={`eyebrow ${light ? 'light' : ''}`}>{children}</p>;
}

export function SectionHead({ eyebrow, title, text, center, light }) {
  return (
    <div className={`section-head ${center ? 'center' : ''} ${light ? 'light' : ''}`}>
      {eyebrow && <Eyebrow light={light}>{eyebrow}</Eyebrow>}
      <h2 className="display">{title}</h2>
      {text && <p className="lede">{text}</p>}
    </div>
  );
}

export function Button({ to, href, children, variant = 'solid', icon = 'arrow', onClick, type, disabled, small }) {
  const cls = `btn btn-${variant} ${small ? 'btn-sm' : ''}`;
  const inner = <>{children}{icon && <Icon name={icon} size={18} />}</>;
  if (to) return <Link to={to} className={cls}>{inner}</Link>;
  if (href) return <a href={href} className={cls} target="_blank" rel="noreferrer">{inner}</a>;
  return <button type={type || 'button'} className={cls} onClick={onClick} disabled={disabled}>{inner}</button>;
}

/** Placeholder for real photography. Replace with <img> once photos are supplied. */
export function Photo({ label, ratio = '4/5', tone = 'light', className = '', portrait, img, src, alt, sizes = '(max-width: 900px) 100vw, 50vw', eager, children }) {
  const im = img || (src ? { src, alt } : null);
  return (
    <div className={`photo photo-${tone} ${im ? 'has-img' : ''} ${className}`} style={{ aspectRatio: ratio }}>
      {im && (
        <img
          src={im.src}
          srcSet={im.srcSet}
          sizes={im.srcSet ? sizes : undefined}
          alt={alt ?? im.alt ?? ''}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          style={im.pos ? { objectPosition: im.pos } : undefined}
          onError={(e) => { if (im.fallback && e.currentTarget.src !== im.fallback) { e.currentTarget.srcset = ''; e.currentTarget.src = im.fallback; } }}
        />
      )}
      <div className="photo-shape" />
      {false && portrait && (
        <svg className="bust" viewBox="0 0 400 400" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
          <defs><linearGradient id="bg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c9baa5" /><stop offset="1" stopColor="#ae9c84" /></linearGradient></defs>
          <ellipse cx="200" cy="168" rx="50" ry="62" fill="url(#bg1)" opacity=".55" />
          <path d="M80 400c10-84 58-136 120-136s110 52 120 136Z" fill="url(#bg1)" opacity=".55" />
        </svg>
      )}
      {children}
      {label && !im && <span className="photo-label">{label}</span>}
    </div>
  );
}

export function Accordion({ items }) {
  const [open, setOpen] = useState(0);
  return (
    <div className="accordion">
      {items.map((it, i) => (
        <div className={`acc-item ${open === i ? 'open' : ''}`} key={it.q}>
          <button className="acc-q" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}>
            <span>{it.q}</span>
            <Icon name={open === i ? 'minus' : 'plus'} size={18} />
          </button>
          <div className="acc-a"><p>{it.a}</p></div>
        </div>
      ))}
    </div>
  );
}

export function BeforeAfter({ caption, sub, before, after, isReal }) {
  const [pos, setPos] = useState(50);
  const ref = useRef(null);
  const move = (clientX) => {
    const r = ref.current.getBoundingClientRect();
    setPos(Math.max(4, Math.min(96, ((clientX - r.left) / r.width) * 100)));
  };
  return (
    <figure className="ba">
      <div
        className="ba-frame"
        ref={ref}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e.clientX); }}
        onPointerMove={(e) => e.buttons && move(e.clientX)}
      >
        <div className="ba-img ba-before" style={before ? { backgroundImage: `url("${before}")` } : null}><span>Before</span></div>
        <div className="ba-img ba-after" style={{ clipPath: `inset(0 0 0 ${pos}%)`, ...(after ? { backgroundImage: `url("${after}")` } : {}) }}><span>After</span></div>
        <div className="ba-handle" style={{ left: `${pos}%` }}><i /></div>
        <input type="range" min="4" max="96" value={pos} onChange={(e) => setPos(+e.target.value)} aria-label={`Compare before and after: ${caption}`} />
      </div>
      <figcaption><b>{caption}</b><span>{sub}</span><em>{isReal ? 'Shared with written patient consent · individual results vary' : 'Placeholder · the clinic\'s consented patient photos will appear here'}</em></figcaption>
    </figure>
  );
}
