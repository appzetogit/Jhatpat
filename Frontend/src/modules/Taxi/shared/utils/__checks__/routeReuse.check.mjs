import assert from 'node:assert';
const { remainingRoute } = await import('../routeReuse.js');
const entry = { at: 1000, distanceMeters: 2000, durationMillis: 200000, path: [{ lat: 28.60, lng: 77.30 }, { lat: 28.60, lng: 77.31 }, { lat: 28.60, lng: 77.32 }] };
const half = remainingRoute(entry, { lat: 28.60005, lng: 77.31 }, 2000);
assert.ok(half && Math.abs(half.distanceMeters - 1000) < 20 && half.path.length <= 3, 'on route: trimmed, no new call');
assert.ok(remainingRoute(entry, { lat: 28.60, lng: 77.305 }, 2000), 'between two points still counts as on route');
assert.strictEqual(remainingRoute(entry, { lat: 28.603, lng: 77.31 }, 2000), null, '330 m off: new route');
assert.strictEqual(remainingRoute(entry, { lat: 28.60, lng: 77.31 }, 1000 + 6 * 60 * 1000), null, 'too old: new route');
console.log('route reuse ok');
