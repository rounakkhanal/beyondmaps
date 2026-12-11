import * as THREE from './runtime.js';
import { mergeGeometries } from './runtime.js';

export function prepGeo(
  g,
  tx = 0,
  ty = 0,
  tz = 0,
  ry = 0,
  rx = 0,
  rz = 0,
  aoLow = 0.72,
  aoHigh = 1.0,
) {
  let out = g.index ? g.toNonIndexed() : g;
  if (rx || ry || rz) {
    out.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')));
  }
  const pos = out.attributes.position;
  let minY = Infinity,
    maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const py = pos.getY(i);
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
  }
  const span = Math.max(0.001, maxY - minY);
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - minY) / span;
    const c = aoLow + (aoHigh - aoLow) * t;
    colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = c;
  }
  out.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  if (tx || ty || tz) out.translate(tx, ty, tz);
  if (!out.attributes.normal) out.computeVertexNormals();
  if (!out.attributes.uv) {
    out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
  }
  for (const key of Object.keys(out.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv' && key !== 'color')
      out.deleteAttribute(key);
  }
  return out;
}

// Flared concave Newar pagoda roof (returns { top, soffit, ribs } for multi-material shading contrast)
function makePagodaRoofParts(innerHalf, outerHalf, rise, layers = 4) {
  const topPos = [],
    topUv = [];
  const sofPos = [],
    sofUv = [];
  const pushQuad = (pos, uv, a, b, c, d, ua, ub, uc, ud) => {
    pos.push(
      a[0],
      a[1],
      a[2],
      b[0],
      b[1],
      b[2],
      c[0],
      c[1],
      c[2],
      a[0],
      a[1],
      a[2],
      c[0],
      c[1],
      c[2],
      d[0],
      d[1],
      d[2],
    );
    uv.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1], ua[0], ua[1], uc[0], uc[1], ud[0], ud[1]);
  };

  const ring = (t, isCorner) => {
    const s = innerHalf + (outerHalf - innerHalf) * t;
    const sag = Math.pow(t, 0.7) * rise;
    const lip = t > 0.78 ? Math.pow((t - 0.78) / 0.22, 2) * rise * 0.14 : 0;
    const cornerLift = isCorner && t > 0.7 ? Math.pow((t - 0.7) / 0.3, 2) * rise * 0.28 : 0;
    return { s, y: rise - sag + lip + cornerLift };
  };

  const dirs = [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ];
  const segs = 4;

  for (let side = 0; side < 4; side++) {
    const [sx0, sz0] = dirs[side];
    const [sx1, sz1] = dirs[(side + 1) % 4];
    for (let r = 0; r < layers; r++) {
      const t0 = r / layers,
        t1 = (r + 1) / layers;
      for (let e = 0; e < segs; e++) {
        const u0 = e / segs,
          u1 = (e + 1) / segs;
        const ptAt = (t, u) => {
          const edgeMid = 1 - Math.abs(u * 2 - 1);
          const { s, y } = ring(t, true);
          const { y: yMid } = ring(t, false);
          return [
            (sx0 + (sx1 - sx0) * u) * s,
            y * (1 - edgeMid) + yMid * edgeMid,
            (sz0 + (sz1 - sz0) * u) * s,
          ];
        };
        const p00 = ptAt(t0, u0),
          p10 = ptAt(t0, u1);
        const p11 = ptAt(t1, u1),
          p01 = ptAt(t1, u0);
        pushQuad(
          topPos,
          topUv,
          p00,
          p01,
          p11,
          p10,
          [u0 * 3, t0 * 2],
          [u0 * 3, t1 * 2],
          [u1 * 3, t1 * 2],
          [u1 * 3, t0 * 2],
        );

        // Dark underside soffit & fascia lip create crisp eave shadow
        const th = 0.24;
        const b00 = [p00[0], p00[1] - th, p00[2]];
        const b10 = [p10[0], p10[1] - th, p10[2]];
        const b11 = [p11[0], p11[1] - th, p11[2]];
        const b01 = [p01[0], p01[1] - th, p01[2]];
        pushQuad(sofPos, sofUv, b01, b00, b10, b11, [0, 0], [0, 1], [1, 1], [1, 0]);
        if (r === layers - 1) {
          pushQuad(sofPos, sofUv, p01, b01, b11, p11, [0, 0], [0, 1], [1, 1], [1, 0]);
        }
      }
    }
  }

  const mk = (p, u) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
    g.computeVertexNormals();
    return g;
  };
  return { top: mk(topPos, topUv), soffit: mk(sofPos, sofUv) };
}

function makeHippedRoof(hw, hd, rise) {
  const isX = hw >= hd;
  const ridge = Math.max(0, Math.abs(hw - hd));
  const rx = isX ? ridge : 0,
    rz = isX ? 0 : ridge;
  const e = 0.75;
  const x = hw + e,
    z = hd + e;
  const pos = [],
    uv = [];
  const tri = (a, b, c) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    uv.push(a[0] * 0.15, a[2] * 0.15, b[0] * 0.15, b[2] * 0.15, c[0] * 0.15, c[2] * 0.15);
  };
  const A = [-x, 0, z],
    B = [x, 0, z],
    C = [x, 0, -z],
    D = [-x, 0, -z];
  if (isX) {
    const L = [-rx, rise, 0],
      R = [rx, rise, 0];
    tri(A, B, R);
    tri(A, R, L);
    tri(B, C, R);
    tri(C, D, L);
    tri(C, L, R);
    tri(D, A, L);
  } else {
    const F = [0, rise, rz],
      K = [0, rise, -rz];
    tri(A, B, F);
    tri(B, C, K);
    tri(B, K, F);
    tri(C, D, K);
    tri(D, A, F);
    tri(D, F, K);
  }
  tri(D, C, B);
  tri(D, B, A);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// Cruciform stepped mandala terrace with alternating stone shadow risers & cardinal stairs
function addCruciformPlinth(buckets, cx, cz, baseRadius, tiers) {
  for (let i = 0; i < tiers; i++) {
    const h = 1.45;
    const y = i * h + h * 0.5;
    const s = baseRadius * (1 - 0.14 * i);
    buckets.plaster.push(
      prepGeo(new THREE.BoxGeometry(s * 1.56, h, s * 1.56), cx, y, cz, 0, 0, 0, 0.72, 1.0),
    );
    buckets.plaster.push(
      prepGeo(new THREE.BoxGeometry(s * 1.92, h, s * 1.02), cx, y, cz, 0, 0, 0, 0.72, 1.0),
    );
    buckets.plaster.push(
      prepGeo(new THREE.BoxGeometry(s * 1.02, h, s * 1.92), cx, y, cz, 0, 0, 0, 0.72, 1.0),
    );
    // Dark stone cornice trim separating each terrace clearly
    buckets.stoneDark.push(
      prepGeo(
        new THREE.BoxGeometry(s * 1.98, 0.24, s * 1.08),
        cx,
        y + h * 0.5,
        cz,
        0,
        0,
        0,
        0.7,
        0.95,
      ),
    );
    buckets.stoneDark.push(
      prepGeo(
        new THREE.BoxGeometry(s * 1.08, 0.24, s * 1.98),
        cx,
        y + h * 0.5,
        cz,
        0,
        0,
        0,
        0.7,
        0.95,
      ),
    );
  }
  // 4 cardinal entrance gateways/stair blocks
  const gateDist = baseRadius * 0.98;
  for (const [dx, dz, rot] of [
    [0, 1, 0],
    [0, -1, 0],
    [1, 0, Math.PI / 2],
    [-1, 0, Math.PI / 2],
  ]) {
    buckets.stone.push(
      prepGeo(
        new THREE.BoxGeometry(baseRadius * 0.34, tiers * 1.35, baseRadius * 0.22),
        cx + dx * gateDist,
        tiers * 0.65,
        cz + dz * gateDist,
        rot,
        0,
        0,
        0.68,
        0.95,
      ),
    );
  }
}

export function buildSiteGroup(parts, mats) {
  const buckets = {
    gold: [],
    silver: [],
    roofTile: [],
    brick: [],
    timber: [],
    stone: [],
    stoneDark: [],
    plaster: [],
    domeWash: [],
    eyes: [],
    monastery: [],
    townClay: [],
    shadow: [],
  };
  const flagPos = [],
    flagCol = [];

  const addShadow = (cx, cz, sx, sz) => {
    buckets.shadow.push(
      prepGeo(new THREE.PlaneGeometry(sx, sz), cx, 0.06, cz, 0, -Math.PI / 2, 0, 1, 1),
    );
  };

  // Integer-snapped UV tiling so window bays never slice awkwardly on building walls
  const addUVBox = (
    arr,
    w,
    h,
    d,
    x,
    y,
    z,
    ry = 0,
    bayWidth = 4.6,
    bayHeight = 5.4,
    aoLow = 0.65,
  ) => {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv;
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const rxW = Math.max(1, Math.round(w / bayWidth));
    const rxD = Math.max(1, Math.round(d / bayWidth));
    const ryH = Math.max(1, Math.round(h / bayHeight));
    for (let i = 0; i < pos.count; i++) {
      const nx = Math.abs(norm.getX(i));
      const ny = Math.abs(norm.getY(i));
      const px = pos.getX(i),
        py = pos.getY(i),
        pz = pos.getZ(i);
      if (nx > 0.5) uv.setXY(i, ((pz + d * 0.5) / d) * rxD, ((py + h * 0.5) / h) * ryH);
      else if (ny > 0.5) uv.setXY(i, ((px + w * 0.5) / w) * rxW, ((pz + d * 0.5) / d) * rxD);
      else uv.setXY(i, ((px + w * 0.5) / w) * rxW, ((py + h * 0.5) / h) * ryH);
    }
    arr.push(prepGeo(g, x, y, z, ry, 0, 0, aoLow, 1.0));
  };

  const addGajur = (cx, y, cz, scale) => {
    const pts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.75 * scale, 0),
      new THREE.Vector2(0.55 * scale, 0.35 * scale),
      new THREE.Vector2(0.95 * scale, 0.65 * scale),
      new THREE.Vector2(0.42 * scale, 1.1 * scale),
      new THREE.Vector2(0.65 * scale, 1.55 * scale),
      new THREE.Vector2(0.2 * scale, 2.2 * scale),
      new THREE.Vector2(0.03 * scale, 3.4 * scale),
    ];
    buckets.gold.push(prepGeo(new THREE.LatheGeometry(pts, 14), cx, y, cz, 0, 0, 0, 0.85, 1.05));
  };

  const M = {
    stupa(east, north, r, pf) {
      const cx = east,
        cz = -north;
      const tiers = 3;
      // Dark stone skirt below datum prevents floating corners on hilltops
      buckets.stoneDark.push(
        prepGeo(
          new THREE.BoxGeometry(r * pf * 1.9, 2.5, r * pf * 1.04),
          cx,
          -1.25,
          cz,
          0,
          0,
          0,
          0.55,
          0.85,
        ),
      );
      buckets.stoneDark.push(
        prepGeo(
          new THREE.BoxGeometry(r * pf * 1.04, 2.5, r * pf * 1.9),
          cx,
          -1.25,
          cz,
          0,
          0,
          0,
          0.55,
          0.85,
        ),
      );
      addShadow(cx, cz, r * pf * 2.5, r * pf * 2.5);

      addCruciformPlinth(buckets, cx, cz, r * pf * 0.54, tiers);
      const baseTop = tiers * 1.45;

      // Sculpted dome drum collar + smooth hemisphere Anda dome
      buckets.stoneDark.push(
        prepGeo(
          new THREE.CylinderGeometry(r * 1.02, r * 1.04, 0.8, 36),
          cx,
          baseTop + 0.4,
          cz,
          0,
          0,
          0,
          0.72,
          0.92,
        ),
      );
      const domeH = r * 0.82;
      const dome = new THREE.SphereGeometry(r, 36, 16, 0, Math.PI * 2, 0, Math.PI * 0.5);
      dome.scale(1, domeH / r, 1);
      buckets.domeWash.push(prepGeo(dome, cx, baseTop + 0.5, cz, 0, 0, 0, 0.8, 1.0));

      // Bold Harmika cube with painted Buddha Wisdom Eyes + 4 golden torana gables
      const harmY = baseTop + 0.5 + domeH * 0.95;
      const e = r * 0.31;
      const harmH = r * 0.36;
      buckets.eyes.push(
        prepGeo(
          new THREE.BoxGeometry(e * 2, harmH, e * 2),
          cx,
          harmY + harmH * 0.5,
          cz,
          0,
          0,
          0,
          0.9,
          1.0,
        ),
      );
      buckets.gold.push(
        prepGeo(
          new THREE.BoxGeometry(e * 2.26, harmH * 0.2, e * 2.26),
          cx,
          harmY + harmH,
          cz,
          0,
          0,
          0,
          0.75,
          1.0,
        ),
      );
      for (const [dx, dz, rot] of [
        [0, 1, 0],
        [0, -1, 0],
        [1, 0, Math.PI / 2],
        [-1, 0, Math.PI / 2],
      ]) {
        buckets.gold.push(
          prepGeo(
            new THREE.ConeGeometry(e * 0.62, harmH * 0.75, 4),
            cx + dx * e * 1.04,
            harmY + harmH * 1.15,
            cz + dz * e * 1.04,
            rot + Math.PI / 4,
            0,
            0,
            0.8,
            1.05,
          ),
        );
      }

      // Crisp 13-tier stepped LatheGeometry spire + Chatra umbrella
      const spireBase = harmY + harmH + harmH * 0.1;
      const pts = [];
      const u = r * 0.068;
      for (let j = 0; j < 13; j++) {
        const rad = r * 0.25 * (1 - j * 0.058);
        pts.push(new THREE.Vector2(rad, j * u));
        pts.push(new THREE.Vector2(rad * 0.94, (j + 0.72) * u));
        pts.push(new THREE.Vector2(rad * 0.72, (j + 0.96) * u));
      }
      const chatraY = 13 * u;
      pts.push(
        new THREE.Vector2(r * 0.08, chatraY),
        new THREE.Vector2(r * 0.25, chatraY + r * 0.03),
        new THREE.Vector2(r * 0.22, chatraY + r * 0.08),
        new THREE.Vector2(r * 0.1, chatraY + r * 0.14),
        new THREE.Vector2(r * 0.02, chatraY + r * 0.38),
      );
      buckets.gold.push(
        prepGeo(new THREE.LatheGeometry(pts, 20), cx, spireBase, cz, 0, 0, 0, 0.85, 1.05),
      );

      // Tight, vivid catenary prayer-flag garlands draping cleanly from spire to dome rim
      const palette = [
        [0.14, 0.34, 0.8],
        [0.95, 0.93, 0.88],
        [0.84, 0.18, 0.16],
        [0.14, 0.58, 0.38],
        [0.94, 0.7, 0.14],
      ];
      const topY = spireBase + chatraY * 0.75;
      const endY = baseTop + 1.1;
      const anchorR = r * 1.01;
      const segs = 12;
      for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2 + 0.39;
        const dx = Math.cos(ang),
          dz = Math.sin(ang);
        const px = -dz * 0.24,
          pz = dx * 0.24;
        for (let s = 0; s < segs; s++) {
          const t0 = s / segs,
            t1 = (s + 1) / segs;
          const pt = (t) => {
            const rad = r * 0.13 + (anchorR - r * 0.13) * t;
            const sag = Math.sin(t * Math.PI) * r * 0.12;
            return [cx + dx * rad, topY + (endY - topY) * t - sag, cz + dz * rad];
          };
          const A = pt(t0),
            B = pt(t1);
          const C = [A[0] + px, A[1] - 0.5, A[2] + pz];
          const D = [B[0] + px, B[1] - 0.5, B[2] + pz];
          flagPos.push(...A, ...B, ...C, ...B, ...D, ...C);
          const col = palette[(a + s) % palette.length];
          for (let q = 0; q < 6; q++) flagCol.push(...col);
        }
      }
    },

    pagoda(east, north, w, tiers, sh, plinthSteps, roofType) {
      const cx = east,
        cz = -north;
      const isGold = roofType === 'gold';
      const roofArr = isGold ? buckets.gold : buckets.roofTile;
      addShadow(cx, cz, w * (3.2 + plinthSteps * 0.5), w * (3.2 + plinthSteps * 0.5));
      const baseHalf = w * (1.45 + 0.28 * Math.max(0, plinthSteps - 1));
      buckets.stoneDark.push(
        prepGeo(
          new THREE.BoxGeometry(baseHalf * 2, 2.5, baseHalf * 2),
          cx,
          -1.25,
          cz,
          0,
          0,
          0,
          0.55,
          0.85,
        ),
      );

      let z = 0;
      for (let i = 0; i < plinthSteps; i++) {
        const half = w * (1.45 + 0.28 * (plinthSteps - 1 - i));
        buckets.stone.push(
          prepGeo(
            new THREE.BoxGeometry(half * 2, 0.92, half * 2),
            cx,
            z + 0.46,
            cz,
            0,
            0,
            0,
            0.72,
            0.96,
          ),
        );
        // Dark shadow lip beneath each stepped terrace
        buckets.stoneDark.push(
          prepGeo(
            new THREE.BoxGeometry(half * 2.04, 0.16, half * 2.04),
            cx,
            z + 0.96,
            cz,
            0,
            0,
            0,
            0.65,
            0.88,
          ),
        );
        z += 1.05;
      }

      for (let i = 0; i < tiers; i++) {
        const hw = w * (1 - 0.15 * i);
        const wallH = sh * (i === 0 ? 1 : 0.85);
        const eave = hw * 1.94;

        // Recessed Newar brick core darkened near upper eaves
        addUVBox(
          buckets.brick,
          hw * 1.88,
          wallH,
          hw * 1.88,
          cx,
          z + wallH * 0.5,
          cz,
          0,
          3.6,
          3.8,
          0.58,
        );
        for (const [sx, sz] of [
          [1, 1],
          [-1, 1],
          [1, -1],
          [-1, -1],
        ]) {
          buckets.timber.push(
            prepGeo(
              new THREE.BoxGeometry(hw * 0.18, wallH, hw * 0.18),
              cx + sx * hw * 0.9,
              z + wallH * 0.5,
              cz + sz * hw * 0.9,
              0,
              0,
              0,
              0.65,
              0.95,
            ),
          );
        }
        if (i === 0) {
          for (const [dx, dz, rot] of [
            [0, 1, 0],
            [0, -1, 0],
            [1, 0, Math.PI / 2],
            [-1, 0, Math.PI / 2],
          ]) {
            buckets.timber.push(
              prepGeo(
                new THREE.BoxGeometry(hw * 0.72, wallH * 0.76, 0.28),
                cx + dx * hw * 0.95,
                z + wallH * 0.38,
                cz + dz * hw * 0.95,
                rot,
              ),
            );
            buckets.gold.push(
              prepGeo(
                new THREE.BoxGeometry(hw * 0.52, wallH * 0.62, 0.34),
                cx + dx * hw * 0.97,
                z + wallH * 0.35,
                cz + dz * hw * 0.97,
                rot,
              ),
            );
          }
        }

        // Angled 45° wooden tundal roof struts
        const strutCount = Math.max(2, Math.round(hw * 0.48));
        for (let side = 0; side < 4; side++) {
          const rot = (side * Math.PI) / 2;
          for (let k = 0; k < strutCount; k++) {
            const off = (((k + 0.5) / strutCount) * 2 - 1) * hw * 0.76;
            const lx = Math.sin(rot) * (hw * 1.15) + Math.cos(rot) * off;
            const lz = Math.cos(rot) * (hw * 1.15) - Math.sin(rot) * off;
            buckets.timber.push(
              prepGeo(
                new THREE.BoxGeometry(0.24, hw * 0.85, 0.24),
                cx + lx,
                z + wallH * 0.82,
                cz + lz,
                rot,
                0.55,
                0,
                0.6,
                0.9,
              ),
            );
          }
        }

        const roofRise = Math.max(1.9, hw * 0.44);
        const parts = makePagodaRoofParts(hw * 0.88, eave, roofRise);
        roofArr.push(prepGeo(parts.top, cx, z + wallH * 0.82, cz, 0, 0, 0, 0.76, 1.02));
        // Dark timber soffit underside gives overhanging eaves rich depth!
        buckets.timber.push(prepGeo(parts.soffit, cx, z + wallH * 0.82, cz, 0, 0, 0, 0.45, 0.75));
        // Gilded corner hip ribs hugging the concave roof curve + upturned corner finials
        for (const [sx, sz] of [
          [1, 1],
          [-1, 1],
          [1, -1],
          [-1, -1],
        ]) {
          const ribLen = Math.hypot(eave - hw * 0.88, roofRise) * 1.36;
          const midR = (hw * 0.88 + eave) * 0.5;
          const ry = Math.atan2(sx, sz);
          const cornerY = z + wallH * 0.82 + roofRise * 0.42;
          buckets.gold.push(
            prepGeo(
              new THREE.BoxGeometry(0.24, 0.24, ribLen),
              cx + sx * midR,
              z + wallH * 0.82 + roofRise * 0.44,
              cz + sz * midR,
              ry,
              Math.atan2(roofRise, (eave - hw * 0.88) * 1.41),
              0,
              0.85,
              1.05,
            ),
          );
          buckets.gold.push(
            prepGeo(
              new THREE.ConeGeometry(0.28, 0.72, 6),
              cx + sx * (eave * 0.99),
              cornerY + 0.25,
              cz + sz * (eave * 0.99),
              0,
              0,
              0,
              0.88,
              1.05,
            ),
          );
        }
        buckets.gold.push(
          prepGeo(
            new THREE.BoxGeometry(hw * 1.82, 0.36, hw * 1.82),
            cx,
            z + wallH * 0.82 + roofRise + 0.1,
            cz,
            0,
            0,
            0,
            0.82,
            1.02,
          ),
        );

        z += wallH * 0.82 + roofRise * 0.74;
      }

      addGajur(cx, z + w * 0.22, cz, Math.max(0.9, w * 0.24));
    },

    shikhara(east, north, w, n) {
      const cx = east,
        cz = -north;
      addShadow(cx, cz, w * 3.8, w * 3.8);
      buckets.stoneDark.push(
        prepGeo(new THREE.BoxGeometry(w * 2.9, 2.5, w * 2.9), cx, -1.25, cz, 0, 0, 0, 0.55, 0.85),
      );

      for (let i = 0; i < 2; i++) {
        const s = w * (1.45 - 0.14 * i);
        buckets.stone.push(
          prepGeo(
            new THREE.BoxGeometry(s * 2, 0.95, s * 2),
            cx,
            i * 1.1 + 0.475,
            cz,
            0,
            0,
            0,
            0.7,
            0.96,
          ),
        );
        buckets.stoneDark.push(
          prepGeo(
            new THREE.BoxGeometry(s * 2.04, 0.16, s * 2.04),
            cx,
            i * 1.1 + 1.02,
            cz,
            0,
            0,
            0,
            0.65,
            0.88,
          ),
        );
      }
      const z0 = 2.2;

      // Open columned ground arcade with shadowed sanctum core
      const arcadeH = Math.max(2.7, w * 0.58);
      buckets.timber.push(
        prepGeo(
          new THREE.BoxGeometry(w * 1.32, arcadeH, w * 1.32),
          cx,
          z0 + arcadeH * 0.5,
          cz,
          0,
          0,
          0,
          0.4,
          0.7,
        ),
      );
      for (let a = -1; a <= 1; a++) {
        for (let b = -1; b <= 1; b++) {
          if (a === 0 && b === 0) continue;
          buckets.stone.push(
            prepGeo(
              new THREE.BoxGeometry(w * 0.2, arcadeH, w * 0.2),
              cx + a * w * 0.92,
              z0 + arcadeH * 0.5,
              cz + b * w * 0.92,
              0,
              0,
              0,
              0.65,
              0.95,
            ),
          );
        }
      }
      // Projecting cornice eave above veranda
      buckets.stoneDark.push(
        prepGeo(
          new THREE.BoxGeometry(w * 2.3, 0.35, w * 2.3),
          cx,
          z0 + arcadeH + 0.18,
          cz,
          0,
          0,
          0,
          0.6,
          0.9,
        ),
      );
      buckets.stone.push(
        prepGeo(
          new THREE.BoxGeometry(w * 2.15, 0.45, w * 2.15),
          cx,
          z0 + arcadeH + 0.52,
          cz,
          0,
          0,
          0,
          0.75,
          1.0,
        ),
      );

      // Sculpted Pancha-Ratha curvilinear spire (stepped cross ribs + horizontal bhumi moldings!)
      const spireH = n * 2.2;
      const spireY = z0 + arcadeH + 0.75;
      const tiers = Math.max(5, n + 2);
      for (let i = 0; i < tiers; i++) {
        const t0 = i / tiers,
          t1 = (i + 1) / tiers;
        const h = (t1 - t0) * spireH;
        const y = spireY + t0 * spireH + h * 0.5;
        const taper = 1 - 0.66 * Math.pow((t0 + t1) * 0.5, 1.45);
        const coreS = w * 1.68 * taper;
        // Main square shaft + projecting cardinal ratha ribs
        buckets.stone.push(
          prepGeo(new THREE.BoxGeometry(coreS, h * 0.88, coreS), cx, y, cz, 0, 0, 0, 0.72, 0.98),
        );
        buckets.stone.push(
          prepGeo(
            new THREE.BoxGeometry(coreS * 1.18, h * 0.86, coreS * 0.52),
            cx,
            y,
            cz,
            0,
            0,
            0,
            0.76,
            1.0,
          ),
        );
        buckets.stone.push(
          prepGeo(
            new THREE.BoxGeometry(coreS * 0.52, h * 0.86, coreS * 1.18),
            cx,
            y,
            cz,
            0,
            0,
            0,
            0.76,
            1.0,
          ),
        );
        // Dark horizontal bhumi cornice ring between tiers
        buckets.stoneDark.push(
          prepGeo(
            new THREE.BoxGeometry(coreS * 1.22, h * 0.14, coreS * 0.56),
            cx,
            y + h * 0.45,
            cz,
            0,
            0,
            0,
            0.62,
            0.85,
          ),
        );
        buckets.stoneDark.push(
          prepGeo(
            new THREE.BoxGeometry(coreS * 0.56, h * 0.14, coreS * 1.22),
            cx,
            y + h * 0.45,
            cz,
            0,
            0,
            0,
            0.62,
            0.85,
          ),
        );
      }

      // Corner urushringa miniature turrets
      for (const [sx, sz] of [
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ]) {
        const turH = spireH * 0.44;
        const tPts = [
          new THREE.Vector2(w * 0.28, 0),
          new THREE.Vector2(w * 0.24, turH * 0.62),
          new THREE.Vector2(w * 0.06, turH),
        ];
        const tur = new THREE.LatheGeometry(tPts, 4);
        tur.rotateY(Math.PI / 4);
        buckets.stone.push(
          prepGeo(tur, cx + sx * w * 0.88, spireY, cz + sz * w * 0.88, 0, 0, 0, 0.7, 0.98),
        );
        addGajur(cx + sx * w * 0.88, spireY + turH, cz + sz * w * 0.88, w * 0.09);
      }

      // Ribbed melon Amalaka stone cushion + golden gajur
      const topY = spireY + spireH;
      buckets.stoneDark.push(
        prepGeo(
          new THREE.CylinderGeometry(w * 0.46, w * 0.42, 0.35, 16),
          cx,
          topY + 0.18,
          cz,
          0,
          0,
          0,
          0.65,
          0.9,
        ),
      );
      buckets.stone.push(
        prepGeo(
          new THREE.CylinderGeometry(w * 0.38, w * 0.46, 0.55, 16),
          cx,
          topY + 0.6,
          cz,
          0,
          0,
          0,
          0.75,
          1.0,
        ),
      );
      addGajur(cx, topY + 0.88, cz, Math.max(0.7, w * 0.24));
    },

    block(east, north, a, b, h, matKey = 'brick', t = 0) {
      const cx = east,
        cz = -north;
      const ry = -t;
      addShadow(cx, cz, a * 2.35, b * 2.35);
      buckets.stoneDark.push(
        prepGeo(
          new THREE.BoxGeometry(a * 2.02, 2.5, b * 2.02),
          cx,
          -1.25,
          cz,
          ry,
          0,
          0,
          0.55,
          0.85,
        ),
      );

      const wallArr = buckets[matKey] || buckets.brick;
      addUVBox(wallArr, a * 2, h, b * 2, cx, h * 0.5, cz, ry, 4.8, 5.2, 0.65);

      if (matKey === 'monastery') {
        // Flat Tibetan monastery parapet roof with maroon cornice + golden rooftop ornament
        buckets.stoneDark.push(
          prepGeo(
            new THREE.BoxGeometry(a * 2.08, 0.45, b * 2.08),
            cx,
            h + 0.2,
            cz,
            ry,
            0,
            0,
            0.6,
            0.88,
          ),
        );
        buckets.plaster.push(
          prepGeo(
            new THREE.BoxGeometry(a * 1.9, 0.25, b * 1.9),
            cx,
            h + 0.35,
            cz,
            ry,
            0,
            0,
            0.75,
            0.95,
          ),
        );
      } else {
        // Dark timber eave trim + taller pitched Newar hipped roof
        buckets.timber.push(
          prepGeo(
            new THREE.BoxGeometry(a * 2.12, 0.42, b * 2.12),
            cx,
            h - 0.12,
            cz,
            ry,
            0,
            0,
            0.55,
            0.85,
          ),
        );
        const rise = Math.min(4.2, Math.max(2.1, Math.min(a, b) * 0.52));
        buckets.roofTile.push(prepGeo(makeHippedRoof(a, b, rise), cx, h, cz, ry, 0, 0, 0.72, 1.02));
      }
    },

    court(east, north, a, b, h, t = 5) {
      M.block(east, north - b + t, a, t, h);
      M.block(east, north + b - t, a, t, h);
      M.block(east - a + t, north, t, b - 2 * t, h);
      M.block(east + a - t, north, t, b - 2 * t, h);
    },

    ring(east, north, r, n, h, d = 6) {
      const a = Math.min(((Math.PI * r) / n) * 0.94, d * 1.55);
      const keys = h >= 7 ? ['monastery', 'townClay', 'brick'] : ['brick', 'stone'];
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2;
        const bh = h + ((i * 5) % 3) * (h >= 7 ? 1.6 : 0.45);
        M.block(
          east + r * Math.cos(ang),
          north + r * Math.sin(ang),
          a,
          d,
          bh,
          keys[i % keys.length],
          ang + Math.PI / 2,
        );
      }
    },

    steps(east, north, a, b, n, s, angle = 0) {
      const cx = east,
        cz = -north;
      const ry = -angle;
      for (let i = 0; i < n; i++) {
        const hw = a + (n - 1 - i) * s,
          hd = b + (n - 1 - i) * s;
        buckets.stone.push(
          prepGeo(
            new THREE.BoxGeometry(hw * 2, 1.0, hd * 2),
            cx,
            i * 1.15 + 0.5,
            cz,
            ry,
            0,
            0,
            0.72,
            0.98,
          ),
        );
        buckets.stoneDark.push(
          prepGeo(
            new THREE.BoxGeometry(hw * 2.02, 0.15, hd * 2.02),
            cx,
            i * 1.15 + 1.07,
            cz,
            ry,
            0,
            0,
            0.65,
            0.88,
          ),
        );
      }
    },

    pillar(east, north, r, h, matKey = 'gold') {
      const cx = east,
        cz = -north;
      buckets.stoneDark.push(
        prepGeo(new THREE.BoxGeometry(r * 4.2, 1.1, r * 4.2), cx, 0.55, cz, 0, 0, 0, 0.65, 0.92),
      );
      buckets.stone.push(
        prepGeo(
          new THREE.CylinderGeometry(r * 0.88, r, h - 1.1, 10),
          cx,
          1.1 + (h - 1.1) * 0.5,
          cz,
          0,
          0,
          0,
          0.72,
          0.96,
        ),
      );
      buckets[matKey].push(
        prepGeo(
          new THREE.CylinderGeometry(r * 1.55, r * 0.9, 0.8, 10),
          cx,
          h + 0.4,
          cz,
          0,
          0,
          0,
          0.82,
          1.02,
        ),
      );
      buckets[matKey].push(
        prepGeo(new THREE.SphereGeometry(r * 0.85, 10, 8), cx, h + 1.35, cz, 0, 0, 0, 0.85, 1.05),
      );
    },

    // Sculpted kneeling brass/gold Nandi bull facing East toward the Pashupatinath West Door
    // Gilded kneeling Nandi bull facing +X (east) toward the temple's silver west door
    nandi(east, north) {
      const cx = east,
        cz = -north,
        B = buckets;
      const put = (arr, g, x, y, z, ry = 0, rx = 0, rz = 0, lo = 0.82, hi = 1.04) =>
        arr.push(prepGeo(g, cx + x, y, cz + z, ry, rx, rz, lo, hi));
      const ell = (rx, ry2, rz2) => {
        const g = new THREE.SphereGeometry(1, 16, 12);
        g.scale(rx, ry2, rz2);
        return g;
      };
      addShadow(cx, cz, 6.4, 4.4);
      put(B.stoneDark, new THREE.BoxGeometry(4.8, 0.5, 3.1), 0, 0.25, 0, 0, 0, 0, 0.65, 0.9);
      put(B.stone, new THREE.BoxGeometry(4.2, 0.75, 2.6), 0, 0.88, 0, 0, 0, 0, 0.72, 0.96);
      put(B.gold, ell(1.5, 0.74, 0.8), -0.2, 2.0, 0); // barrel body
      put(B.gold, ell(0.62, 0.52, 0.56), 0.75, 2.72, 0); // shoulder hump
      put(B.gold, ell(0.55, 0.5, 0.5), 1.32, 2.4, 0); // neck
      put(B.gold, new THREE.BoxGeometry(1.0, 0.62, 0.62), 1.98, 2.5, 0, 0, 0, -0.2); // head
      put(B.gold, new THREE.BoxGeometry(0.55, 0.42, 0.5), 2.5, 2.3, 0, 0, 0, -0.2); // muzzle
      for (const sz of [-1, 1]) {
        put(B.gold, new THREE.ConeGeometry(0.1, 0.78, 8), 1.88, 3.0, sz * 0.3, 0, sz * 0.45, -0.25); // horns
        put(B.gold, new THREE.BoxGeometry(0.3, 0.1, 0.26), 1.62, 2.82, sz * 0.46, 0, 0, 0.2); // ears
        put(B.gold, new THREE.BoxGeometry(1.15, 0.3, 0.32), 1.1, 1.38, sz * 0.5); // folded forelegs
        put(B.gold, new THREE.BoxGeometry(1.25, 0.3, 0.36), -1.0, 1.38, sz * 0.52); // folded hind legs
      }
      put(B.gold, new THREE.TorusGeometry(0.55, 0.06, 6, 14), 1.25, 2.1, 0, Math.PI / 2, 0, 0); // bell collar
      for (let k = -2; k <= 2; k++)
        put(
          B.gold,
          new THREE.SphereGeometry(0.08, 6, 5),
          1.25 + Math.cos(k * 0.6) * 0.1,
          1.75,
          k * 0.2,
        );
      put(B.gold, new THREE.BoxGeometry(1.5, 0.1, 1.55), 0.1, 2.68, 0); // saddle cloth
      put(B.gold, new THREE.BoxGeometry(0.1, 0.95, 0.1), -1.72, 2.0, 0, 0, 0, 0.3); // tail
    },

    // Main Pashupatinath temple: ~23.1 m, square plinth, whitewashed cella with four silver doors,
    // two gilded concave roofs on carved 45-degree tundal struts, and a gajur finial.
    pashupatiTemple(east, north) {
      const cx = east,
        cz = -north,
        B = buckets;
      const put = (arr, g, x, y, z, ry = 0, rx = 0, rz = 0, lo = 0.72, hi = 1.0) =>
        arr.push(prepGeo(g, cx + x, y, cz + z, ry, rx, rz, lo, hi));
      const box = (arr, w, h, d, x, y, z, ry = 0, lo = 0.72, hi = 1.0) =>
        put(arr, new THREE.BoxGeometry(w, h, d), x, y, z, ry, 0, 0, lo, hi);
      const SIDES = [
        [1, 0, 0],
        [0, -1, Math.PI / 2],
        [-1, 0, Math.PI],
        [0, 1, -Math.PI / 2],
      ];
      const at = (nx, nz, d, t) => [nx * d - nz * t, nz * d + nx * t];

      addShadow(cx, cz, 38, 38);
      box(B.stoneDark, 29, 2.5, 29, 0, -1.25, 0, 0, 0.55, 0.85);
      box(B.stone, 28, 0.3, 28, 0, 0.15, 0);
      box(B.stone, 26, 1.4, 26, 0, 1.0, 0);
      box(B.stoneDark, 26.2, 0.14, 26.2, 0, 1.64, 0, 0, 0.65, 0.88);
      for (const [nx, nz, ry] of SIDES) {
        for (let j = 0; j < 4; j++) {
          const [x, z] = at(nx, nz, 13 + 0.55 * (3 - j) + 0.275, 0),
            h = 0.42 * (j + 1);
          box(B.stone, 0.55, h, 5.4, x, h / 2, z, ry);
        }
      }

      // ---- cella (inner sanctum cube) ----
      const y0 = 1.7,
        wallH = 5.8,
        hw = 6.7;
      box(B.plaster, hw * 2, wallH, hw * 2, 0, y0 + wallH / 2, 0, 0, 0.66, 1.0);
      box(B.timber, hw * 2 + 0.3, 0.55, hw * 2 + 0.3, 0, y0 + 0.28, 0, 0, 0.55, 0.85);
      box(B.timber, hw * 2 + 0.3, 0.7, hw * 2 + 0.3, 0, y0 + wallH - 0.35, 0, 0, 0.6, 0.9);
      box(B.gold, hw * 2 + 0.1, 0.16, hw * 2 + 0.1, 0, y0 + wallH - 0.8, 0, 0, 0.85, 1.05);
      for (const [sx, sz] of [
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ])
        box(B.timber, 0.55, wallH, 0.55, sx * hw, y0 + wallH / 2, sz * hw, 0, 0.6, 0.92);

      for (const [nx, nz, ry] of SIDES) {
        let [x, z] = at(nx, nz, hw + 0.15, 0);
        box(B.timber, 0.4, 4.3, 4.8, x, y0 + 2.15, z, ry, 0.5, 0.85);
        for (const t of [-1.1, 1.1]) {
          // silver door leaves
          [x, z] = at(nx, nz, hw + 0.38, t);
          box(B.silver, 0.16, 3.7, 2.05, x, y0 + 1.95, z, ry, 0.85, 1.05);
        }
        for (const t of [-2.55, 2.55]) {
          [x, z] = at(nx, nz, hw + 0.3, t);
          box(B.gold, 0.24, 4.5, 0.36, x, y0 + 2.25, z, ry, 0.85, 1.05);
        }
        [x, z] = at(nx, nz, hw + 0.32, 0);
        box(B.gold, 0.3, 0.45, 5.6, x, y0 + 4.55, z, ry, 0.85, 1.05);
        [x, z] = at(nx, nz, hw + 0.45, 0);
        put(
          B.gold,
          new THREE.TorusGeometry(2.3, 0.14, 6, 22, Math.PI),
          x,
          y0 + 4.75,
          z,
          ry - Math.PI / 2,
          0,
          0,
          0.85,
          1.05,
        ); // torana arch
        for (const t of [-4.4, 4.4]) {
          [x, z] = at(nx, nz, hw + 0.1, t);
          box(B.timber, 0.3, 1.5, 1.3, x, y0 + 3.3, z, ry, 0.5, 0.85);
        } // lattice windows
      }

      // ---- one pagoda tier: struts, gilded concave roof, cap, fascia, bells, corner finials ----
      const tier = (wallHw, yEave, inner, outer, rise, run) => {
        const cnt = Math.round((wallHw * 2) / 1.15);
        for (const [nx, nz, ry] of SIDES) {
          for (let k = 0; k < cnt; k++) {
            const t = (((k + 0.5) / cnt) * 2 - 1) * (wallHw - 0.5);
            const [x, z] = at(nx, nz, wallHw + run / 2, t);
            put(
              B.timber,
              new THREE.BoxGeometry(0.26, run * 1.414 + 0.2, 0.26),
              x,
              yEave - 0.1 - run / 2,
              z,
              ry,
              0,
              -Math.PI / 4,
              0.5,
              0.85,
            );
          }
        }
        const parts = makePagodaRoofParts(inner, outer, rise, 5);
        put(B.gold, parts.top, 0, yEave, 0, 0, 0, 0, 0.78, 1.04);
        put(B.timber, parts.soffit, 0, yEave, 0, 0, 0, 0, 0.45, 0.75);
        box(B.gold, inner * 2, 0.3, inner * 2, 0, yEave + rise - 0.15, 0, 0, 0.85, 1.05);
        for (const [nx, nz, ry] of SIDES) {
          const [x, z] = at(nx, nz, outer - 0.05, 0);
          box(B.gold, 0.14, 0.6, outer * 2 + 0.1, x, yEave + 0.3, z, ry, 0.85, 1.05); // gilded fascia
          const bells = Math.round((outer * 2) / 1.8);
          for (let k = 0; k < bells; k++) {
            const [bx, bz] = at(nx, nz, outer - 0.1, (((k + 0.5) / bells) * 2 - 1) * (outer - 0.4));
            put(
              B.gold,
              new THREE.SphereGeometry(0.2, 6, 5),
              bx,
              yEave - 0.3,
              bz,
              0,
              0,
              0,
              0.85,
              1.05,
            ); // hanging bells
          }
        }
        for (const [sx, sz] of [
          [1, 1],
          [-1, 1],
          [1, -1],
          [-1, -1],
        ])
          put(
            B.gold,
            new THREE.ConeGeometry(0.3, 1.2, 6),
            sx * outer * 0.99,
            yEave + 1.0,
            sz * outer * 0.99,
            0,
            0,
            0,
            0.88,
            1.05,
          );
      };
      tier(hw, y0 + wallH - 0.2, 7.3, 11.1, 3.4, 3.4);

      // ---- upper storey ----
      const yU = y0 + wallH + 3.1,
        hU = 4.3,
        hw2 = 4.9;
      box(B.plaster, hw2 * 2, hU, hw2 * 2, 0, yU + hU / 2, 0, 0, 0.66, 1.0);
      box(B.timber, hw2 * 2 + 0.3, 0.6, hw2 * 2 + 0.3, 0, yU + hU - 0.3, 0, 0, 0.6, 0.9);
      for (const [sx, sz] of [
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ])
        box(B.timber, 0.5, hU, 0.5, sx * hw2, yU + hU / 2, sz * hw2, 0, 0.6, 0.92);
      for (const [nx, nz, ry] of SIDES) {
        let [x, z] = at(nx, nz, hw2 + 0.12, 0);
        box(B.timber, 0.3, 2.0, 2.2, x, yU + 2.0, z, ry, 0.5, 0.85);
        [x, z] = at(nx, nz, hw2 + 0.26, 0);
        box(B.gold, 0.14, 1.6, 1.8, x, yU + 2.0, z, ry, 0.85, 1.05);
      }
      tier(hw2, yU + hU - 0.2, 5.3, 8.5, 3.0, 2.8);

      // ---- crown: gilded seat + gajur ----
      const yTop = yU + hU - 0.2 + 3.0;
      box(B.gold, 2.2, 0.5, 2.2, 0, yTop + 0.25, 0, 0, 0.85, 1.05);
      addGajur(cx, yTop + 0.5, cz, 1.5);
    },

    // Ornate Newar gatehouse pavilion marking cardinal courtyard entrances
    gate(east, north, ry = 0) {
      const cx = east,
        cz = -north;
      const hw = 3.2,
        hd = 2.0,
        wallH = 4.6;
      // Flanking brick gate piers + shadowed doorway arch
      for (const sx of [-1, 1]) {
        const px = cx + Math.cos(ry) * sx * (hw * 0.62);
        const pz = cz - Math.sin(ry) * sx * (hw * 0.62);
        addUVBox(buckets.brick, 1.7, wallH, hd * 1.9, px, wallH * 0.5, pz, ry, 2.5, 4.5, 0.65);
      }
      buckets.timber.push(
        prepGeo(
          new THREE.BoxGeometry(hw * 2.0, 1.2, hd * 1.95),
          cx,
          wallH - 0.6,
          cz,
          ry,
          0,
          0,
          0.5,
          0.8,
        ),
      );
      buckets.gold.push(
        prepGeo(
          new THREE.BoxGeometry(2.2, 0.9, hd * 2.1),
          cx,
          wallH - 1.1,
          cz,
          ry,
          0,
          0,
          0.85,
          1.05,
        ),
      );
      // Raised hipped terracotta gatehouse roof + golden ridge finial
      buckets.roofTile.push(
        prepGeo(makeHippedRoof(hw, hd, 2.1), cx, wallH, cz, ry, 0, 0, 0.75, 1.02),
      );
      addGajur(cx, wallH + 2.05, cz, 0.52);
    },

    // Bagmati stone ghat steps descending down toward the river edge (rotatable to align with river bank)
    ghat(east, north, len, stepCount, stepRun = 1.5, angle = 0) {
      const cx = east,
        cz = -north;
      const ry = -angle;
      addShadow(cx, cz, stepCount * stepRun + 4, len + 2);
      buckets.stoneDark.push(
        prepGeo(
          new THREE.BoxGeometry(stepCount * stepRun + 2, 2.5, len),
          cx,
          -1.25,
          cz,
          ry,
          0,
          0,
          0.55,
          0.85,
        ),
      );
      for (let i = 0; i < stepCount; i++) {
        const w = (stepCount - i) * stepRun;
        const h = 0.75;
        const localX = -(i * stepRun * 0.5);
        const sx = cx + Math.cos(ry) * localX;
        const sz = cz - Math.sin(ry) * localX;
        buckets.stone.push(
          prepGeo(
            new THREE.BoxGeometry(w, h, len),
            sx,
            (i - stepCount) * h + h * 0.5,
            sz,
            ry,
            0,
            0,
            0.7,
            0.96,
          ),
        );
        buckets.stoneDark.push(
          prepGeo(
            new THREE.BoxGeometry(w + 0.12, 0.12, len + 0.12),
            sx,
            (i + 1 - stepCount) * h,
            sz,
            ry,
            0,
            0,
            0.62,
            0.85,
          ),
        );
      }
      // Small riverside stone cremation plinths along the lower bank
      const pxLocal = stepCount * stepRun * 0.35;
      for (let p = -1; p <= 1; p++) {
        const pzLocal = p * (len * 0.28);
        const sx = cx + Math.cos(ry) * pxLocal + Math.sin(ry) * pzLocal;
        const sz = cz - Math.sin(ry) * pxLocal + Math.cos(ry) * pzLocal;
        buckets.stoneDark.push(
          prepGeo(
            new THREE.BoxGeometry(2.2, 0.55, 2.2),
            sx,
            1.0 - stepCount * 0.75,
            sz,
            ry,
            0,
            0,
            0.68,
            0.92,
          ),
        );
      }
    },

    // Stone pedestrian footbridge spanning the Bagmati River
    bridge(east, north, span, width, angle = 0) {
      const cx = east,
        cz = -north;
      const ry = -angle;
      buckets.stoneDark.push(
        prepGeo(new THREE.BoxGeometry(span, 0.6, width), cx, -0.15, cz, ry, 0, 0, 0.65, 0.9),
      );
      buckets.stone.push(
        prepGeo(
          new THREE.BoxGeometry(span * 0.98, 0.35, width * 0.92),
          cx,
          0.25,
          cz,
          ry,
          0,
          0,
          0.75,
          0.98,
        ),
      );
      // Parapet railings + abutment piers
      for (const sz of [-1, 1]) {
        const pz = sz * (width * 0.44);
        const rx = Math.sin(ry) * pz,
          rz = Math.cos(ry) * pz;
        buckets.stone.push(
          prepGeo(
            new THREE.BoxGeometry(span, 0.75, 0.28),
            cx + rx,
            0.65,
            cz + rz,
            ry,
            0,
            0,
            0.75,
            1.0,
          ),
        );
      }
      for (const sx of [-0.46, 0, 0.46]) {
        const px = Math.cos(ry) * sx * span,
          pz = -Math.sin(ry) * sx * span;
        buckets.stoneDark.push(
          prepGeo(
            new THREE.BoxGeometry(1.4, 5.4, width * 1.04),
            cx + px,
            -2.3,
            cz + pz,
            ry,
            0,
            0,
            0.55,
            0.88,
          ),
        );
      }
    },

    // Pandra Shivalaya: linear row of 15 domed white-stone Shiva shrines facing West
    shivalayaRow(east, north, count, spacing, angle = 0) {
      const cx = east,
        cz = -north;
      const ry = -angle;
      const totalLen = count * spacing + 2.4;
      addShadow(cx, cz, 6.2, totalLen + 2);
      buckets.stoneDark.push(
        prepGeo(new THREE.BoxGeometry(4.8, 2.6, totalLen), cx, -0.4, cz, ry, 0, 0, 0.55, 0.88),
      );
      buckets.stone.push(
        prepGeo(
          new THREE.BoxGeometry(4.4, 1.1, totalLen - 0.6),
          cx,
          1.45,
          cz,
          ry,
          0,
          0,
          0.72,
          0.96,
        ),
      );

      const domePts = [
        new THREE.Vector2(1.05, 0),
        new THREE.Vector2(1.0, 0.38),
        new THREE.Vector2(0.8, 0.95),
        new THREE.Vector2(0.46, 1.45),
        new THREE.Vector2(0.15, 1.8),
      ];
      for (let i = 0; i < count; i++) {
        const off = (i - (count - 1) * 0.5) * spacing;
        const sx = cx + Math.sin(ry) * off;
        const sz = cz + Math.cos(ry) * off;
        const y0 = 2.0;
        buckets.plaster.push(
          prepGeo(new THREE.BoxGeometry(2.25, 2.1, 2.25), sx, y0 + 1.05, sz, ry, 0, 0, 0.74, 1.0),
        );
        buckets.timber.push(
          prepGeo(
            new THREE.BoxGeometry(0.24, 1.35, 0.95),
            sx - Math.cos(ry) * 1.1,
            y0 + 0.7,
            sz + Math.sin(ry) * 1.1,
            ry,
            0,
            0,
            0.4,
            0.7,
          ),
        );
        buckets.stoneDark.push(
          prepGeo(new THREE.BoxGeometry(2.46, 0.24, 2.46), sx, y0 + 2.18, sz, ry, 0, 0, 0.65, 0.9),
        );
        buckets.plaster.push(
          prepGeo(new THREE.LatheGeometry(domePts, 8), sx, y0 + 2.3, sz, ry, 0, 0, 0.78, 1.0),
        );
        addGajur(sx, y0 + 4.1, sz, 0.28);
      }
    },
  };

  parts.forEach(([type, ...args]) => M[type](...args));

  const group = new THREE.Group();
  for (const [key, list] of Object.entries(buckets)) {
    if (!list.length) continue;
    const merged = mergeGeometries(list, false);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mats[key]);
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  if (flagPos.length) {
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute(flagPos, 3));
    fg.setAttribute('color', new THREE.Float32BufferAttribute(flagCol, 3));
    fg.computeVertexNormals();
    const fMesh = new THREE.Mesh(fg, mats.flags);
    fMesh.frustumCulled = false;
    group.add(fMesh);
  }
  return group;
}
