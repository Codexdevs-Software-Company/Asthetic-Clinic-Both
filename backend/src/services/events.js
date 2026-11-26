// Live updates. Each signed-in browser keeps one Server-Sent Events stream open (GET /api/events);
// when an appointment changes, every staff stream and the owning patient's streams get an event at once.
//
// This bus lives in the API process. To run several API instances, replace publish() with a broadcast
// over Redis pub/sub or MongoDB change streams so every instance hears every change.
const clients = new Set(); // { userId, role, res }

export function subscribe(user, res) {
  const client = { userId: String(user._id), role: user.role, res };
  clients.add(client);
  return () => clients.delete(client);
}

function send(client, event, data) {
  try { client.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); } catch { clients.delete(client); }
}

/** to: { staff: true } and/or { userId } */
export function publish(event, data, to = {}) {
  for (const c of clients) {
    const isStaff = c.role === 'admin' || c.role === 'staff';
    if ((to.staff && isStaff) || (to.userId && c.userId === String(to.userId))) send(c, event, data);
  }
}

export const connectedCount = () => clients.size;

/** Comment frames keep proxies from closing idle streams. */
setInterval(() => { for (const c of clients) { try { c.res.write(': ping\n\n'); } catch { clients.delete(c); } } }, 25000).unref();
