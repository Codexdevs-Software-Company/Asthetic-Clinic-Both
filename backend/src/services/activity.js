import { ActivityLog } from '../models/index.js';

/** The actor fields stored on history entries and activity logs. */
export const actorOf = (user) => (user
  ? { actor: user._id, actorName: user.name, actorRole: user.role }
  : { actor: undefined, actorName: 'system', actorRole: 'system' });

/** Writes one line to the activity log. Never throws: logging must not break the action it records. */
export async function logActivity(user, action, { entity, entityId, summary, ip } = {}) {
  try {
    await ActivityLog.create({ ...actorOf(user), action, entity, entityId: entityId == null ? undefined : String(entityId), summary, ip });
  } catch (e) { console.error('[activity]', e.message); }
}
