// Local, simplified massing model. Coordinates are metres east, north and up.

const brick = '#ad765a',
  wood = '#604739',
  stone = '#bcb3a0',
  white = '#e8e2cf',
  gold = '#dba64c';
export function makeStudy(layout) {
  const faces = [];
  function frustum(x, y, z, w, d, tw, td, h, color, angle = 0) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const ring = (width, depth, height) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([a, b]) => {
        const dx = (a * width) / 2,
          dy = (b * depth) / 2;
        return [x + dx * c + dy * s, y - dx * s + dy * c, height];
      });
    const base = ring(w, d, z),
      top = ring(tw, td, z + h);
    faces.push({ p: top, color, shade: 1 });
    for (let i = 0; i < 4; i++)
      faces.push({
        p: [base[i], base[(i + 1) % 4], top[(i + 1) % 4], top[i]],
        color,
        shade: [0.71, 0.83, 0.96, 0.87][i],
      });
  }
  const box = (x, y, z, w, d, h, col, angle = 0) => frustum(x, y, z, w, d, w, d, h, col, angle);
  function roof(x, y, z, width, cap, h, col) {
    box(x, y, z - 0.35, width, width, 0.4, wood);
    frustum(x, y, z, width, width, width * 0.7, width * 0.7, h * 0.3, col);
    frustum(x, y, z + h * 0.3, width * 0.7, width * 0.7, cap, cap, h * 0.7, col);
  }
  function temple(x, y) {
    box(x, y, 0, 28, 28, 0.5, stone);
    box(x, y, 0.5, 26, 26, 1.2, stone);
    box(x, y, 1.7, 13.4, 13.4, 5.8, white);
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      box(x + a * 6.76, y + b * 6.76, 2, a ? 0.35 : 4.2, b ? 0.35 : 4.2, 3.9, wood);
      box(x + a * 6.94, y + b * 6.94, 2.2, a ? 0.2 : 3.5, b ? 0.2 : 3.5, 3.3, '#b7c3bb');
      for (const k of [-1, 1])
        box(
          x + a * 6.7 + b * k * 5,
          y + b * 6.7 + a * k * 5,
          2.5,
          a ? 0.4 : 1.35,
          b ? 0.4 : 1.35,
          2.2,
          wood,
        );
    }
    roof(x, y, 7.3, 22.2, 14.6, 3.4, gold);
    box(x, y, 10.7, 9.8, 9.8, 4.1, brick);
    roof(x, y, 14.8, 17, 10.6, 3, gold);
    box(x, y, 17.8, 4.4, 4.4, 0.8, gold);
    frustum(x, y, 18.6, 3.2, 3.2, 0.15, 0.15, 4.4, gold);
  }
  const bridges = layout.parts.filter((p) => p[0] === 'bridge');
  if (bridges.length) {
    const [, bx, by, , , angle] = bridges[0];
    box(bx, by, -4.8, 15, 220, 0.15, '#7faaa3', angle);
  }
  for (const [type, x, y, a, b, c, d, e] of layout.parts) {
    switch (type) {
      case 'stupa': {
        box(x, y, 0, a * 2.7, a * 2.7, 1.6, stone);
        const n = 28,
          bands = 10;
        function vertex(i, j) {
          const h = (j * Math.PI) / (2 * bands),
            t = (i * 2 * Math.PI) / n;
          return [
            x + a * Math.cos(t) * Math.cos(h),
            y + a * Math.sin(t) * Math.cos(h),
            1.6 + a * 0.86 * Math.sin(h),
          ];
        }
        for (let j = 0; j < bands; j++)
          for (let i = 0; i < n; i++) {
            faces.push({
              p: [vertex(i, j), vertex(i + 1, j), vertex(i + 1, j + 1), vertex(i, j + 1)],
              color: white,
              shade: 0.83 + 0.14 * Math.cos((i * 2 * Math.PI) / n - 0.5),
            });
          }
        const h = 1.6 + a * 0.86;
        box(x, y, h - 0.15, a * 0.49, a * 0.49, a * 0.35, white);
        for (let i = 0; i < 13; i++) {
          const w = a * 0.47 * (1 - i / 14);
          frustum(x, y, h + a * 0.35 + i * a * 0.055, w, w, w * 0.84, w * 0.84, a * 0.059, gold);
        }
        break;
      }
      case 'ring':
        for (let i = 0; i < b; i++) {
          const t = (i * 2 * Math.PI) / b,
            ex = x + a * Math.cos(t),
            ny = y + a * Math.sin(t);
          box(ex, ny, 0, d || 6, (a * 4) / b, c, brick, -t);
        }
        break;
      case 'pashupatiTemple':
        temple(x, y);
        break;
      case 'court':
        for (const sign of [-1, 1]) {
          box(x + sign * a, y, 0, d ?? 5, 2 * b, c, brick);
          box(x, y + sign * b, 0, 2 * a, d ?? 5, c, brick);
          box(x + sign * a, y, c, (d ?? 5) + 1, 2 * b + 0.5, 0.5, wood);
          box(x, y + sign * b, c, 2 * a + 0.5, (d ?? 5) + 1, 0.5, wood);
        }
        break;
      case 'block':
        box(x, y, 0, 2 * a, 2 * b, c, brick, e || 0);
        frustum(x, y, c, 2 * a + 1, 2 * b + 1, a, b, 2, '#8c5945', e || 0);
        break;
      case 'gate':
        box(x, y, 0, 4.5, 3.2, 3.4, stone, a);
        roof(x, y, 3.4, 6.5, 2.5, 2, wood);
        break;
      case 'pagoda':
        for (let k = 0; k < b; k++) {
          const w = 2 * a * (1 - k * 0.18);
          box(x, y, k * 3.3, w, w, 2.4, brick);
          roof(x, y, k * 3.3 + 2.4, w * 1.5, w * 0.7, 1.45, e === 'gold' ? gold : wood);
        }
        break;
      case 'shikhara':
        frustum(x, y, 0, a * 2, a * 2, 0.4, 0.4, b * 2, white);
        break;
      case 'pillar':
        box(x, y, 0, a * 2, a * 2, b, gold);
        break;
      case 'nandi':
        box(x, y, 0, 4.2, 3.2, 0.7, stone);
        frustum(x, y, 0.7, 3, 1.8, 2.4, 1.4, 1.5, gold);
        box(x + 1.4, y, 1.7, 1, 1, 1, gold);
        break;
      case 'steps':
        for (let k = 0; k < c; k++)
          box(x, y, k * 0.65, 2 * (a + (c - k) * d), 2 * (b + (c - k) * d), 0.65, stone, e);
        break;
      case 'ghat':
        for (let k = 0; k < b; k++) {
          const dx = (b / 2 - k) * c;
          box(x + dx * Math.cos(d), y - dx * Math.sin(d), -4.6, c, a, (k + 1) * 0.75, stone, d);
        }
        break;
      case 'bridge':
        box(x, y, -0.3, a, b, 0.65, stone, c);
        for (const side of [-1, 1])
          box(
            x + side * (b / 2) * Math.sin(c),
            y + side * (b / 2) * Math.cos(c),
            0.35,
            a,
            0.25,
            0.85,
            white,
            c,
          );
        break;
      case 'shivalayaRow':
        for (let k = 0; k < a; k++) {
          const offset = (k - (a - 1) / 2) * b,
            sx = x + offset * Math.sin(c),
            sy = y + offset * Math.cos(c);
          box(sx, sy, 0, 2.4, 2.4, 2.1, white, c);
          frustum(sx, sy, 2.1, 2.8, 2.8, 0.45, 0.45, 1.8, white, c);
        }
        break;
    }
  }
  return faces;
}
export const presets = {
  Roofline: { center: [0, 0, 9], yaw: -0.72, tilt: 0.43, span: 64 },
  Riverbank: { center: [28, -24, 2], yaw: 1.42, tilt: 0.59, span: 144 },
  Ghats: { center: [57, -40, 0], yaw: 1.12, tilt: 0.52, span: 76 },
};
function shade(hex, light) {
  const n = parseInt(hex.slice(1), 16);
  return (
    'rgb(' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * light)).join(',') + ')'
  );
}
export function drawStudy(canvas, faces, view) {
  const width = canvas.clientWidth,
    height = canvas.clientHeight,
    ratio = Math.min(devicePixelRatio || 1, 1.5);
  if (!width || !height) return;
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = '#edece0';
  ctx.fillRect(0, 0, width, height);
  const scale = Math.min(width * 0.9, height * 0.95) / view.span;
  const cy = Math.cos(view.yaw),
    sy = Math.sin(view.yaw),
    ct = Math.cos(view.tilt),
    st = Math.sin(view.tilt);
  const project = ([px, py, pz]) => {
    const x = px - view.center[0],
      y = py - view.center[1],
      z = pz - view.center[2];
    const far = y * cy + x * sy;
    return [
      width * 0.5 + (x * cy - y * sy) * scale,
      height * 0.51 - (far * st + z * ct) * scale,
      far * ct - z * st,
    ];
  };
  // Project the raised shell onto the ground along one fixed world-space sunlight direction.
  ctx.beginPath();
  for (const face of faces) {
    if (face.color === '#7faaa3') continue;
    face.p.forEach(([x, y, z], i) => {
      const pt = project([x + Math.max(0, z) * 0.66, y - Math.max(0, z) * 0.4, 0]);
      if (i) ctx.lineTo(pt[0], pt[1]);
      else ctx.moveTo(pt[0], pt[1]);
    });
    ctx.closePath();
  }
  ctx.fillStyle = 'rgba(67,61,42,.17)';
  ctx.fill();
  const ranked = faces.map(({ p, color, shade: light }) => {
    const points = p.map(project);
    return {
      points,
      depth: points.reduce((n, v) => n + v[2], 0) / points.length,
      color: shade(color, light),
    };
  });
  ranked.sort((a, b) => b.depth - a.depth);
  for (const face of ranked) {
    const { points } = face;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (const p of points.slice(1)) ctx.lineTo(p[0], p[1]);
    ctx.closePath();
    ctx.fillStyle = face.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(61,55,41,.19)';
    ctx.lineWidth = 0.55;
    ctx.stroke();
  }
}
