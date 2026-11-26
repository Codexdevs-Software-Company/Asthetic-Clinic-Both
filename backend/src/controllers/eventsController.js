// GET /api/events — a Server-Sent Events stream of live changes for the signed-in user.
// Browsers open it with fetch() and the Authorization header (EventSource cannot send headers).
import { subscribe } from '../services/events.js';

export function stream(req, res) {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.status(200);
  res.flushHeaders?.();
  res.write(`retry: 5000\nevent: ready\ndata: ${JSON.stringify({ role: req.user.role })}\n\n`);
  const off = subscribe(req.user, res);
  req.on('close', off);
}
