/*
 * Live tracking asks for the route again on every GPS update, and every ask is a
 * billed Routes call. While the driver is still on the route we already have,
 * the rest of that route is the answer, so no call is needed.
 */
export const ON_ROUTE_METERS = 120;
export const ROUTE_MAX_AGE_MS = 5 * 60 * 1000;

const M_PER_DEG = 111320;

// Flat-earth projection around the point: exact enough over a few hundred metres.
const nearestOnSegment = (p, a, b) => {
  const kx = M_PER_DEG * Math.cos((p.lat * Math.PI) / 180);
  const ax = (a.lng - p.lng) * kx; const ay = (a.lat - p.lat) * M_PER_DEG;
  const dx = (b.lng - a.lng) * kx; const dy = (b.lat - a.lat) * M_PER_DEG;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / len2)) : 0;
  return { off: Math.hypot(ax + t * dx, ay + t * dy), t, length: Math.sqrt(len2) };
};

/**
 * The part of a cached route still ahead of `origin`, or null when a new route
 * is needed (too old, or the driver has left it).
 */
export function remainingRoute(entry, origin, now = Date.now()) {
  const path = entry?.path;
  if (!path || path.length < 2 || now - entry.at > ROUTE_MAX_AGE_MS) return null;

  let best = null;
  let total = 0;
  for (let i = 0; i < path.length - 1; i += 1) {
    const hit = nearestOnSegment(origin, path[i], path[i + 1]);
    if (!best || hit.off < best.off) best = { ...hit, i, before: total };
    total += hit.length;
  }
  if (!best || best.off > ON_ROUTE_METERS) return null;

  const left = total ? Math.max(0, total - (best.before + best.t * best.length)) / total : 0;
  return {
    path: [{ lat: origin.lat, lng: origin.lng }, ...path.slice(best.i + 1)],
    distanceMeters: Math.round(entry.distanceMeters * left),
    durationMillis: Math.round(entry.durationMillis * left),
  };
}
