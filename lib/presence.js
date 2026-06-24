export const PRESENCE_TIMEOUT_MS = 3 * 60 * 1000;

export function getPresenceCutoff(now = new Date()) {
  return new Date(now.getTime() - PRESENCE_TIMEOUT_MS);
}

export function isPresenceOnline(userDoc, now = new Date()) {
  if (!userDoc || userDoc.isActive === false) return false;
  if (!userDoc.onlineStatus) return false;
  if (!userDoc.lastSeenAt) return false;

  const seenAt = new Date(userDoc.lastSeenAt);
  if (Number.isNaN(seenAt.getTime())) return false;

  return seenAt >= getPresenceCutoff(now);
}
