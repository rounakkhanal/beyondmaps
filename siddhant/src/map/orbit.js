// Integrate the bearing explicitly; interpolating directly to +360 takes the shortest path (zero).
export function startRevolution(
  step,
  done,
  { duration = 18000, request = requestAnimationFrame, cancel = cancelAnimationFrame } = {},
) {
  let handle,
    start,
    stopped = false;
  function tick(now) {
    if (stopped) return;
    start ??= now;
    const t = Math.min(1, (now - start) / duration);
    step(360 * t * t * (3 - 2 * t));
    if (t < 1 && !stopped) handle = request(tick);
    else if (!stopped) done();
  }
  handle = request(tick);
  return () => {
    stopped = true;
    cancel(handle);
  };
}
