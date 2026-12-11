import * as THREE from './runtime.js';
import { mergeGeometries } from './runtime.js';
import { prepGeo } from './architecture.js';

export function buildForest(map, origin, mats, zones) {
  const R = 111320;
  const cosLat = Math.cos((origin[1] * Math.PI) / 180);
  const originElev = map.queryTerrainElevation(origin, { exaggerated: true });
  if (originElev === null) return null;

  const canopies = [],
    trunks = [];
  // Deterministic Mrigasthali (SE + NE eastern slopes) + Bankali (SW) woodland scatter
  const patches = [
    [95, -24, 34, 16],
    [116, -68, 38, 18],
    [135, 16, 44, 18],
    [142, 82, 48, 20],
    [182, 136, 52, 20],
    [-250, -310, 45, 16],
  ];
  let seed = 137;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (const [px, pz, rad, count] of patches) {
    for (let i = 0; i < count; i++) {
      const ang = rnd() * Math.PI * 2;
      const dist = Math.sqrt(rnd()) * rad;
      const east = px + Math.cos(ang) * dist;
      const north = pz + Math.sin(ang) * dist;
      const lng = origin[0] + east / (R * cosLat);
      const lat = origin[1] + north / R;
      if (zones.some(([x, z, radius]) => Math.hypot(east - x, north - z) < radius)) continue;

      const elev = map.queryTerrainElevation([lng, lat]);
      if (elev === null) continue;
      const yBase = elev - originElev - 0.4;
      const h = 5.5 + rnd() * 5.0;
      const r = 2.4 + rnd() * 2.0;

      trunks.push(
        prepGeo(
          new THREE.CylinderGeometry(0.24, 0.38, h * 0.48, 6),
          east,
          yBase + h * 0.24,
          -north,
          0,
          0,
          0,
          0.6,
          0.9,
        ),
      );
      canopies.push(
        prepGeo(
          new THREE.ConeGeometry(r, h * 0.62, 7),
          east,
          yBase + h * 0.58,
          -north,
          rnd() * 3,
          0,
          0,
          0.68,
          1.0,
        ),
      );
      canopies.push(
        prepGeo(
          new THREE.ConeGeometry(r * 0.72, h * 0.52, 7),
          east,
          yBase + h * 0.85,
          -north,
          rnd() * 3,
          0,
          0,
          0.76,
          1.05,
        ),
      );
    }
  }

  if (!canopies.length) return null;
  const g = new THREE.Group();
  const cMesh = new THREE.Mesh(mergeGeometries(canopies, false), mats.foliage);
  const tMesh = new THREE.Mesh(mergeGeometries(trunks, false), mats.timber);
  cMesh.frustumCulled = tMesh.frustumCulled = false;
  g.add(tMesh, cMesh);
  return g;
}
