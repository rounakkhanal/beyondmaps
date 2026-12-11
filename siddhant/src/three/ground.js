export function offsetMeters([lng, lat], east, north) {
  return [lng + east / (111320 * Math.cos((lat * Math.PI) / 180)), lat + north / 111320];
}
// Bridges span two banks. Ghats descend from their landward end toward the water.
export function bankElevation(part, location, elevation) {
  const [type, , , length, count, runOrAngle, angle = 0] = part;
  const bridge = type === 'bridge';
  const bearing = bridge ? runOrAngle : angle;
  const half = bridge ? length * 0.46 : (count * runOrAngle) / 2;
  const east = half * Math.cos(bearing),
    north = -half * Math.sin(bearing);
  const upper = elevation(offsetMeters(location, -east, -north));
  const lower = elevation(offsetMeters(location, east, north));
  if (upper == null || lower == null) return elevation(location) ?? 0;
  return bridge ? Math.max(upper, lower) : Math.max(upper, lower + count * 0.75);
}
