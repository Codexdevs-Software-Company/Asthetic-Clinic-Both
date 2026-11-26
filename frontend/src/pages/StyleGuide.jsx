import Icon from '../components/Icon.jsx';
import { Button, Eyebrow, Photo } from '../components/ui.jsx';
import { images } from '../images.js';

// Living style guide: #style-guide. Keeps designers and developers on one palette.
const swatches = [
  ['Porcelain', '#FBF9F6', 'Page background', 'var(--porcelain)'],
  ['Linen', '#F4EFE8', 'Alternate sections', 'var(--paper)'],
  ['Sand', '#EAE3D9', 'Placeholders, tinted surfaces', 'var(--sand)'],
  ['Sage Mist', '#E3EBE5', 'Icon circles, notices, selected states', 'var(--sage-tint)'],
  ['Evergreen', '#24453E', 'Primary buttons, links, active states', 'var(--primary)', true],
  ['Deep Evergreen', '#1A342E', 'Hover, call-to-action band', 'var(--primary-d)', true],
  ['Forest Night', '#142A25', 'Footer', 'var(--deep)', true],
  ['Ink', '#1F3B35', 'Headings', 'var(--ink)', true],
  ['Warm Graphite', '#4A4741', 'Body text', 'var(--text)', true],
  ['Taupe', '#6F6962', 'Secondary text', 'var(--mid)', true],
  ['Bronze', '#8A6A45', 'Accent text: eyebrows, labels, icons', 'var(--bronze)', true],
  ['Champagne', '#C9AD84', 'Rules, stars, accents on dark', 'var(--champagne)'],
];

const contrast = [
  ['Ink on Porcelain', '11.5 : 1', 'AAA'], ['Body text on Porcelain', '8.8 : 1', 'AAA'], ['Taupe on Porcelain', '4.6 : 1', 'AA'],
  ['Bronze on Porcelain', '4.7 : 1', 'AA'], ['Porcelain on Evergreen', '10.0 : 1', 'AAA'], ['Evergreen on Sage Mist', '8.7 : 1', 'AAA'],
];

export default function StyleGuide() {
  return (
    <>
      <section className="page-hero">
        <div className="container">
          <Eyebrow>Brand style guide</Eyebrow>
          <h1 className="display lg">Porcelain, <em>Evergreen</em> &amp; Champagne</h1>
          <p className="lede">Warm porcelain surfaces for a calm, welcoming feel; deep evergreen for medical trust and natural results; champagne and bronze in small doses for quiet luxury.</p>
        </div>
      </section>
      <section className="section pt0">
        <div className="container">
          <div className="sg-swatches">
            {swatches.map(([n, hex, role, v, dark]) => (
              <div className="sg-sw" key={n}>
                <i style={{ background: v }} className={dark ? 'dk' : ''}>{hex}</i>
                <b>{n}</b><span>{role}</span>
              </div>
            ))}
          </div>

          <div className="sg-row">
            <div className="panel">
              <h3>Gradients</h3>
              <div className="sg-grad" style={{ background: 'radial-gradient(60% 70% at 88% 18%, rgba(159,181,168,.35), transparent 65%), linear-gradient(180deg, #FBF9F6, #F4EFE8)' }}><span>Hero · porcelain to linen with a sage glow</span></div>
              <div className="sg-grad dk" style={{ background: 'linear-gradient(135deg, #24453E, #1A342E)' }}><span>Call to action · evergreen</span></div>
              <div className="sg-grad" style={{ background: 'linear-gradient(135deg, #DCC6A2, #B8956A)' }}><span>Champagne · thin accents only</span></div>
            </div>
            <div className="panel">
              <h3>Typography</h3>
              <p className="display" style={{ fontSize: 46, margin: '0 0 6px' }}>Cormorant Garamond</p>
              <p className="muted small">Headings, quotes, prices · 400–500 · italic for emphasis in Bronze</p>
              <p style={{ fontSize: 18, color: 'var(--text)', margin: '18px 0 4px' }}>Inter for body copy and interface text.</p>
              <p className="muted small">16–18 px body · 1.7 line height · eyebrow labels 12 px, 0.22em tracking, uppercase, Bronze</p>
            </div>
          </div>

          <div className="sg-row">
            <div className="panel">
              <h3>Buttons</h3>
              <div className="sg-btns">
                <Button>Primary</Button>
                <Button variant="outline">Secondary</Button>
                <Button variant="text" icon="arrow">Text link</Button>
              </div>
              <div className="sg-btns sg-dark">
                <Button variant="light">On dark</Button>
                <Button variant="ghost-light" icon="chat">Ghost</Button>
              </div>
            </div>
            <div className="panel">
              <h3>Cards and borders</h3>
              <div className="sg-card">
                <Photo img={images.styleSample} ratio="16/9" tone="light" />
                <div className="t-body">
                  <span className="t-cat">Skin</span>
                  <h3 style={{ font: '500 24px/1.15 var(--serif)', color: 'var(--ink)', margin: '8px 0' }}>White card on porcelain</h3>
                  <p className="muted small" style={{ margin: 0 }}>1px Linen border (#E7E0D6), 18px radius, soft evergreen-tinted shadow on hover.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="panel">
            <h3>Accessibility (WCAG 2.2)</h3>
            <div className="sg-contrast">
              {contrast.map(([k, r, g]) => <div key={k}><span>{k}</span><b>{r}</b><em>{g}</em></div>)}
            </div>
            <p className="muted small" style={{ marginTop: 14 }}><Icon name="shield" size={16} /> Champagne (2.7 : 1 on porcelain) is decorative only: rules, stars, icons and text on dark backgrounds.</p>
          </div>
        </div>
      </section>
    </>
  );
}
