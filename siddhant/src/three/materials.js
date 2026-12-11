import * as THREE from './runtime.js';

function makeCanvasTex(size, drawFn, srgb = true) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  drawFn(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMaterialLibrary() {
  // 1. Detailed Newar Dachi Appa brick + recessed carved sal-wood window bays
  const brickTex = makeCanvasTex(256, (ctx, n) => {
    ctx.fillStyle = '#8b3b20';
    ctx.fillRect(0, 0, n, n);
    for (let y = 0; y < n; y += 8) {
      ctx.fillStyle = y % 16 === 0 ? 'rgba(42,14,6,0.34)' : 'rgba(225,135,95,0.12)';
      ctx.fillRect(0, y, n, 2);
      const off = (y / 8) % 2 ? 12 : 0;
      for (let x = off; x < n; x += 24) {
        ctx.fillStyle = 'rgba(30,10,4,0.24)';
        ctx.fillRect(x, y, 2, 8);
      }
    }
    const drawWin = (wx, wy, ww, wh) => {
      // Recessed stone/wood sill shadow
      ctx.fillStyle = '#201109';
      ctx.fillRect(wx - 6, wy - 6, ww + 12, wh + 12);
      ctx.fillStyle = '#4f2c19';
      ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
      ctx.fillStyle = '#120a06';
      ctx.fillRect(wx, wy, ww, wh);
      // Fine carved latticework
      ctx.fillStyle = '#6c3f26';
      for (let gx = wx + 5; gx < wx + ww; gx += 6) ctx.fillRect(gx, wy, 2, wh);
      for (let gy = wy + 6; gy < wy + wh; gy += 7) ctx.fillRect(wx, gy, ww, 2);
    };
    drawWin(34, 42, 46, 62);
    drawWin(176, 42, 46, 62);
    drawWin(34, 152, 46, 62);
    drawWin(176, 152, 46, 62);
    // Carved timber string-course band
    ctx.fillStyle = '#2a160c';
    ctx.fillRect(0, 120, n, 12);
    ctx.fillStyle = '#6d3e24';
    ctx.fillRect(0, 123, n, 3);
  });

  // 2. Terracotta jhingati roof tiles with deep shadow flutes
  const tileTex = makeCanvasTex(128, (ctx, n) => {
    ctx.fillStyle = '#7b341b';
    ctx.fillRect(0, 0, n, n);
    for (let x = 0; x < n; x += 8) {
      ctx.fillStyle = 'rgba(245,190,155,0.16)';
      ctx.fillRect(x, 0, 2, n);
      ctx.fillStyle = 'rgba(22,8,3,0.45)';
      ctx.fillRect(x + 4, 0, 4, n);
    }
    for (let y = 0; y < n; y += 16) {
      ctx.fillStyle = 'rgba(18,6,2,0.38)';
      ctx.fillRect(0, y, n, 2);
    }
  });

  // 3. Stupa limewash dome with crisp warm ivory tone & saffron lotus petal wash
  const domeTex = makeCanvasTex(256, (ctx, n) => {
    ctx.fillStyle = '#dfd8ca';
    ctx.fillRect(0, 0, n, n);
    for (let i = 0; i < 800; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(140,125,105,0.09)' : 'rgba(255,255,255,0.12)';
      ctx.fillRect((i * 73) % n, (i * 137) % n, 5, 4);
    }
    // Lower weathered plinth tint
    const baseG = ctx.createLinearGradient(0, n * 0.4, 0, n);
    baseG.addColorStop(0, 'rgba(120,105,85,0)');
    baseG.addColorStop(1, 'rgba(95,82,66,0.22)');
    ctx.fillStyle = baseG;
    ctx.fillRect(0, n * 0.4, n, n * 0.6);

    // Rich saffron lotus-petal washes descending from top crown
    ctx.fillStyle = '#d68319';
    for (let x = 0; x < n; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 16, 0);
      ctx.quadraticCurveTo(x + 12, n * 0.25, x + 8, n * 0.34);
      ctx.quadraticCurveTo(x + 4, n * 0.25, x, 0);
      ctx.fill();
    }
  });
  domeTex.wrapT = THREE.ClampToEdgeWrapping;

  // 4. High-contrast Harmika Buddha Wisdom Eyes
  const eyesTex = makeCanvasTex(256, (ctx, n) => {
    ctx.fillStyle = '#d9a12b';
    ctx.fillRect(0, 0, n, n);
    ctx.fillStyle = '#9e2816';
    ctx.fillRect(0, 0, n, 30);
    ctx.fillStyle = '#f5eedc';
    ctx.fillRect(14, 36, n - 28, n - 52);

    const drawEye = (cx) => {
      ctx.strokeStyle = '#14234f';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 38, 102);
      ctx.quadraticCurveTo(cx, 72, cx + 38, 102);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#111622';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx - 36, 128);
      ctx.quadraticCurveTo(cx, 102, cx + 36, 128);
      ctx.quadraticCurveTo(cx, 154, cx - 36, 128);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#16275c';
      ctx.beginPath();
      ctx.arc(cx, 128, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#080c18';
      ctx.beginPath();
      ctx.arc(cx, 128, 6, 0, Math.PI * 2);
      ctx.fill();
    };
    drawEye(76);
    drawEye(180);

    ctx.fillStyle = '#bf2315';
    ctx.beginPath();
    ctx.arc(128, 86, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#16275c';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(128, 166, 12, Math.PI * 0.85, Math.PI * 2.55);
    ctx.quadraticCurveTo(132, 198, 118, 212);
    ctx.stroke();
  });

  // 5. Carved stone courses for shikharas & plinths (prevents flat white look)
  const stoneTex = makeCanvasTex(128, (ctx, n) => {
    ctx.fillStyle = '#b4a68e';
    ctx.fillRect(0, 0, n, n);
    for (let y = 0; y < n; y += 16) {
      ctx.fillStyle = 'rgba(55,44,32,0.26)';
      ctx.fillRect(0, y, n, 2);
      ctx.fillStyle = 'rgba(255,248,235,0.14)';
      ctx.fillRect(0, y + 2, n, 2);
    }
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(60,48,35,0.08)' : 'rgba(255,250,240,0.08)';
      ctx.fillRect((i * 41) % n, (i * 89) % n, 4, 4);
    }
  });

  // 6. Tibetan monastery whitewash + red gyeltsen roof band (for Boudhanath kora)
  const monasteryTex = makeCanvasTex(256, (ctx, n) => {
    ctx.fillStyle = '#ded5c3';
    ctx.fillRect(0, 0, n, n);
    // Maroon top frieze band
    ctx.fillStyle = '#751f18';
    ctx.fillRect(0, 0, n, 30);
    ctx.fillStyle = '#d49a2a';
    ctx.fillRect(0, 28, n, 4);
    // Framed Tibetan windows with dark trapezoid borders
    for (const wy of [56, 152]) {
      for (const wx of [34, 108, 182]) {
        ctx.fillStyle = '#1d1814';
        ctx.fillRect(wx - 4, wy - 4, 42, 54);
        ctx.fillStyle = '#31231b';
        ctx.fillRect(wx + 2, wy + 2, 30, 42);
        ctx.fillStyle = '#8d2f22';
        ctx.fillRect(wx - 6, wy - 8, 46, 6);
      }
    }
  });

  // 7. Ground AO contact shadow decal
  const shadowTex = makeCanvasTex(128, (ctx, n) => {
    const g = ctx.createRadialGradient(n / 2, n / 2, n * 0.14, n / 2, n / 2, n * 0.5);
    g.addColorStop(0, 'rgba(12,8,4,0.55)');
    g.addColorStop(0.65, 'rgba(12,8,4,0.22)');
    g.addColorStop(1, 'rgba(12,8,4,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, n, n);
  });

  return {
    // ONLY metallic gold gets strong envMap reflections; matte stone/plaster keeps crisp sun-shadow contrast!
    silver: new THREE.MeshStandardMaterial({
      color: '#d6dbe1',
      metalness: 0.9,
      roughness: 0.28,
      envMapIntensity: 1.0,
      vertexColors: true,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: '#e2a832',
      metalness: 0.84,
      roughness: 0.26,
      envMapIntensity: 1.15,
      vertexColors: true,
    }),
    roofTile: new THREE.MeshStandardMaterial({
      map: tileTex,
      roughness: 0.84,
      metalness: 0.04,
      envMapIntensity: 0.08,
      vertexColors: true,
    }),
    brick: new THREE.MeshStandardMaterial({
      map: brickTex,
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.05,
      vertexColors: true,
    }),
    timber: new THREE.MeshStandardMaterial({
      color: '#321b0f',
      roughness: 0.86,
      metalness: 0.04,
      envMapIntensity: 0.06,
      vertexColors: true,
    }),
    stone: new THREE.MeshStandardMaterial({
      map: stoneTex,
      roughness: 0.9,
      metalness: 0.02,
      envMapIntensity: 0.06,
      vertexColors: true,
    }),
    stoneDark: new THREE.MeshStandardMaterial({
      color: '#7c6f5d',
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.05,
      vertexColors: true,
    }),
    plaster: new THREE.MeshStandardMaterial({
      color: '#dbd3c3',
      roughness: 0.88,
      metalness: 0.01,
      envMapIntensity: 0.06,
      vertexColors: true,
    }),
    domeWash: new THREE.MeshStandardMaterial({
      map: domeTex,
      roughness: 0.86,
      metalness: 0.01,
      envMapIntensity: 0.06,
      vertexColors: true,
    }),
    eyes: new THREE.MeshStandardMaterial({
      map: eyesTex,
      roughness: 0.46,
      metalness: 0.18,
      envMapIntensity: 0.25,
      vertexColors: true,
    }),
    flags: new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      envMapIntensity: 0.05,
      side: THREE.DoubleSide,
    }),
    monastery: new THREE.MeshStandardMaterial({
      map: monasteryTex,
      roughness: 0.88,
      envMapIntensity: 0.06,
      vertexColors: true,
    }),
    townClay: new THREE.MeshStandardMaterial({
      color: '#c99568',
      map: brickTex,
      roughness: 0.88,
      envMapIntensity: 0.05,
      vertexColors: true,
    }),
    foliage: new THREE.MeshStandardMaterial({
      color: '#38643a',
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.04,
      vertexColors: true,
    }),
    shadow: new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  };
}

// Normalizes geometry + applies subtle vertical ambient-occlusion vertex gradient (low=aoLow, high=aoHigh)
