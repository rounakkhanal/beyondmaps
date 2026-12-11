// Only replace a complete, simple footprint that encloses a model anchor.
export function containsPoint(ring, [x, y]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i],
      [bx, by] = ring[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}
export function replacementId(feature, anchors) {
  const { geometry, id } = feature;
  if (id == null || geometry?.type !== 'Polygon' || geometry.coordinates.length !== 1) return null;
  const [ring] = geometry.coordinates;
  for (const { center, radius } of anchors) {
    const lonScale = 111320 * Math.cos((center[1] * Math.PI) / 180);
    if (
      containsPoint(ring, center) &&
      ring.every(
        ([x, y]) => Math.hypot((x - center[0]) * lonScale, (y - center[1]) * 111320) <= radius,
      )
    )
      return id;
  }
  return null;
}
export function modelAnchors(parts, [lng, lat]) {
  const lonScale = 111320 * Math.cos((lat * Math.PI) / 180);
  return parts.flatMap(([type, east, north, width]) => {
    const radius =
      type === 'pashupatiTemple'
        ? 20
        : type === 'pagoda' || type === 'shikhara'
          ? width * 1.5
          : type === 'stupa'
            ? width
            : 0;
    return radius > 0 ? [{ center: [lng + east / lonScale, lat + north / 111320], radius }] : [];
  });
}
