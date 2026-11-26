// Downloads the stock photos into src/assets/photos/ so the site serves them itself
// (faster, no third-party requests). Usage:  npm run photos   then   npm run build
import { writeFile, mkdir } from 'node:fs/promises';
import { unsplash } from '../src/photos.js';

const out = new URL('../src/assets/photos/', import.meta.url);
await mkdir(out, { recursive: true });
for (const [key, p] of Object.entries(unsplash)) {
  const url = `https://images.unsplash.com/${p.id}?auto=format&fm=jpg&fit=crop&q=80&w=1600`;
  const res = await fetch(url);
  if (!res.ok) { console.error(`✗ ${key}: HTTP ${res.status}`); continue; }
  await writeFile(new URL(`stock-${key}.jpg`, out), Buffer.from(await res.arrayBuffer()));
  console.log(`✓ ${key}  (${p.by}, ${p.page})`);
}
