/*
 * A GPS position the way Rapido-style apps take it.
 *
 * getCurrentPosition() hands back the FIRST fix the phone has, and with
 * maximumAge it may be a 30-second-old one. That first fix is often a coarse
 * Wi-Fi / cell-tower guess, hundreds of metres to kilometres off, so the pickup
 * pin landed on the wrong street.
 *
 * This asks the GPS to keep reporting (watchPosition, no cached fixes), keeps
 * the most accurate reading, and answers as soon as it is good enough:
 *   - within `desiredAccuracy` metres: right away;
 *   - within `acceptAccuracy` metres: after `settleMs`, to let it tighten a little;
 *   - otherwise at the timeout, with the best reading seen.
 * A rider who has not allowed location gets the permission error straight away.
 *
 * Same call shape as navigator.geolocation.getCurrentPosition(success, error,
 * options), so a screen switches by changing the function name.
 */

const DEFAULTS = {
  desiredAccuracy: 25,
  acceptAccuracy: 80,
  settleMs: 3500,
  timeoutMs: 12000,
};

export function getAccuratePosition(options = {}) {
  const cfg = { ...DEFAULTS, ...options };
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject({ code: 2, message: 'Geolocation is not available' });
      return;
    }

    let best = null;
    let lastError = null;
    let finished = false;
    let watchId = null;
    const startedAt = Date.now();
    const timers = [];

    const finish = () => {
      if (finished) return;
      finished = true;
      timers.forEach(clearTimeout);
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      if (best) resolve(best);
      else reject(lastError || { code: 3, message: 'Timed out getting your location' });
    };

    watchId = navigator.geolocation.watchPosition(
      (position) => {
        const accuracy = Number(position.coords.accuracy);
        if (!best || accuracy < Number(best.coords.accuracy)) {
          best = position;
          if (typeof cfg.onProgress === 'function') cfg.onProgress(position);
        }
        if (Number(best.coords.accuracy) <= cfg.desiredAccuracy) finish();
      },
      (error) => {
        lastError = error;
        // Permission denied will not fix itself; anything else may be a passing gap.
        if (error?.code === 1) finish();
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: cfg.timeoutMs },
    );

    timers.push(setTimeout(() => {
      if (best && Number(best.coords.accuracy) <= cfg.acceptAccuracy) finish();
    }, cfg.settleMs));
    timers.push(setTimeout(finish, Math.max(1000, cfg.timeoutMs - (Date.now() - startedAt))));
  });
}

/** Drop-in for navigator.geolocation.getCurrentPosition(success, error, options). */
export function getAccurateCurrentPosition(onSuccess, onError, options = {}) {
  const { timeout, desiredAccuracy, acceptAccuracy, settleMs, onProgress } = options;
  getAccuratePosition({
    ...(timeout ? { timeoutMs: timeout } : {}),
    ...(desiredAccuracy ? { desiredAccuracy } : {}),
    ...(acceptAccuracy ? { acceptAccuracy } : {}),
    ...(settleMs ? { settleMs } : {}),
    ...(onProgress ? { onProgress } : {}),
  }).then(onSuccess, (error) => onError?.(error));
}
