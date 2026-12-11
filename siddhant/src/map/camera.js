export const valleyBounds = [
  [85.18, 27.58],
  [85.53, 27.82],
];
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function zoomPitch(zoom) {
  const t = Math.max(0, Math.min(1, (zoom - 12.7) / 3.2));
  return 60 * t * t * (3 - 2 * t);
}
export function pitchFor(mode, zoom) {
  return mode === 'auto' ? zoomPitch(zoom) : mode === '3d' ? 60 : 0;
}

// The short side of the map controls framing even when the guide occupies half a phone screen.
export function destination(site, place, mode, viewport, elevation) {
  const center = place?.location ?? site.location;
  const span = place ? (place.kind === 'park' ? 195 : 68) : site.camera.spanMeters;
  const usable = Math.max(120, Math.min(viewport.width * 0.74, viewport.height * 0.67));
  const metersPerWorldPixel = 78271.51696 * Math.cos((center[1] * Math.PI) / 180);
  const zoom = Math.max(
    14.5,
    Math.min(place ? 19 : 18.65, Math.log2((metersPerWorldPixel * usable) / span)),
  );
  return {
    center,
    zoom,
    bearing: place?.bearing ?? site.camera.bearing,
    pitch: mode === '2d' ? 0 : place ? 52 : site.camera.pitch,
    ...(Number.isFinite(elevation) ? { elevation } : {}),
  };
}
