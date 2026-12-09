// Procedural, photo-like surfaces. paintSurface(g, W, H, kind, v) draws variant v (1-5) of kind on a 2D context already scaled to CSS px.
const rng = (s) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function noiseKit(seed) { // value noise and fractal sums of it
  const r = rng(seed), p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  const P = new Uint8Array(512); for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  const V = Float32Array.from({ length: 256 }, () => r());
  const f = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf);
    const X = xi & 255, Y = yi & 255, a = V[P[X + P[Y]]], b = V[P[X + 1 + P[Y]]], c = V[P[X + P[Y + 1]]], d = V[P[X + 1 + P[Y + 1]]];
    return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
  };
  const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < o; i++) { s += a * f(x, y); t += a; x = x * 2.03 + 17.1; y = y * 2.03 + 3.7; a *= 0.5; } return s / t; };
  return { f, fbm, r };
}
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgba = (c, a = 1) => 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + a + ')';
function field(g, W, H, s, fn) { // per-pixel painter at s px per CSS px, smoothed up to the context
  const w = Math.ceil(W * s), h = Math.ceil(H * s), c = document.createElement('canvas'); c.width = w; c.height = h;
  const cx = c.getContext('2d'), im = cx.createImageData(w, h), d = im.data;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 4, col = fn(i / s, j / s); d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; d[k + 3] = 255; }
  cx.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(c, 0, 0, W, H); return c;
}
function snapshot(g, W, H) { const c = document.createElement('canvas'); c.width = g.canvas.width; c.height = g.canvas.height; c.getContext('2d').drawImage(g.canvas, 0, 0); c.k = g.canvas.width / W; return c; }
function lensDrop(g, bg, x, y, r, sq) { // a water drop on glass: a tiny lens showing a wide patch of what is behind it, upside down
  const k = bg.k, ry = r * (sq || 1), span = Math.max(5, 13 - r * 0.7), m = g.getTransform().a;
  g.save(); g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, 6.283); g.clip();
  g.translate(x, y); g.scale(1, -1); g.drawImage(bg, (x - r * span) * k, (y - ry * span) * k, r * 2 * span * k, ry * 2 * span * k, -r, -ry, r * 2, ry * 2); g.setTransform(m, 0, 0, m, 0, 0);
  g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x - r, y - ry, r * 2, ry * 2); // the lens gathers light
  if (r > 1.6) { const c = g.createRadialGradient(x + r * 0.1, y + ry * 0.62, 0, x + r * 0.1, y + ry * 0.62, r * 0.7); c.addColorStop(0, 'rgba(255,250,240,.26)'); c.addColorStop(1, 'rgba(255,250,240,0)'); g.fillStyle = c; g.fillRect(x - r, y - ry, r * 2, ry * 2); }
  g.globalCompositeOperation = 'source-over';
  const e = g.createRadialGradient(x, y, r * 0.8, x, y, r * 1.02); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,' + (r > 1.6 ? 0.55 : 0.3) + ')');
  g.fillStyle = e; g.fillRect(x - r, y - ry, r * 2, ry * 2); g.restore();
  if (r > 1.2) { g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.ellipse(x - r * 0.32, y - ry * 0.42, r * 0.16, r * 0.1, -0.6, 0, 6.283); g.fill(); }
}
function bead(g, x, y, r, a = 1) { // a drop sitting on an opaque surface: dark rim, bright cap, small shadow
  g.fillStyle = 'rgba(0,0,0,' + 0.28 * a + ')'; g.beginPath(); g.ellipse(x + r * 0.15, y + r * 0.25, r, r * 0.92, 0, 0, 6.283); g.fill();
  const b = g.createRadialGradient(x - r * 0.25, y - r * 0.3, r * 0.1, x, y, r); b.addColorStop(0, 'rgba(255,255,255,' + 0.5 * a + ')'); b.addColorStop(0.5, 'rgba(255,255,255,' + 0.08 * a + ')'); b.addColorStop(0.85, 'rgba(255,255,255,' + 0.18 * a + ')'); b.addColorStop(1, 'rgba(0,0,0,' + 0.3 * a + ')');
  g.fillStyle = b; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
  g.fillStyle = 'rgba(255,255,255,' + 0.9 * a + ')'; g.beginPath(); g.ellipse(x - r * 0.35, y - r * 0.38, r * 0.2, r * 0.13, -0.6, 0, 6.283); g.fill();
}

// ── tent: fabric seen from inside ─────────────────────────────────────────
const TENT = [
  { base: [70, 82, 46], light: [255, 186, 110], lx: 0.2, ly: 0.85, lamp: 0.9, ripstop: 1, seam: 1 },           // olive nylon, lantern low on the left
  { base: [205, 88, 24], light: [255, 214, 150], lx: 0.5, ly: 0.25, lamp: 1.1, glow: 1, dome: 1 },              // orange dome, lit through from outside
  { base: [26, 38, 66], light: [150, 180, 235], lx: 0.75, ly: 0.1, lamp: 0.55, ripstop: 1, dew: 1 },            // navy, moonlight, condensation
  { base: [176, 156, 118], light: [255, 196, 120], lx: 0.5, ly: 1.05, lamp: 1, canvas: 1, bell: 1 },            // cotton bell tent, warm light inside
  { base: [62, 72, 66], light: [215, 225, 230], lx: 0.5, ly: -0.3, lamp: 0.7, ripstop: 1, shadows: 1 },         // grey-green, rain sitting on the outside
];
function tent(g, W, H, v, N) {
  const o = TENT[v - 1], lx = o.lx * W, ly = o.ly * H, sig = (o.glow ? 0.9 : 0.62) * Math.max(W, H * 0.6);
  const apx = o.dome ? W * 0.55 : o.bell ? W * 0.5 : W * (0.3 + N.r() * 0.4), apy = o.dome ? H * 0.08 : o.bell ? -H * 0.05 : -H * 0.25, C = [];
  for (let i = 0, n = 7 + Math.floor(N.r() * 4); i < n; i++) { // creases start at a stake or pole on an edge and fade toward the apex
    const u = N.r(), x0 = u < 0.35 ? 0 : u < 0.7 ? W : N.r() * W, y0 = u < 0.7 ? H * (0.25 + N.r() * 0.75) : H;
    let dx = apx - x0, dy = apy - y0; const len = Math.hypot(dx, dy), t = (N.r() - 0.5) * 0.5; dx /= len; dy /= len;
    C.push([x0, y0, dx * Math.cos(t) - dy * Math.sin(t), dx * Math.sin(t) + dy * Math.cos(t), len * (0.3 + N.r() * 0.45), 3 + N.r() * 6, 0.1 + N.r() * 0.16]);
  }
  field(g, W, H, 1, (x, y) => {
    const bw = N.fbm(x * 0.003, y * 0.003, 2), wv = (N.fbm(x * 0.01, y * 0.01, 2) - 0.5) * 14;
    let sh = 0.9 + (bw - 0.5) * 0.3 + Math.sin((x * 0.6 + y * 0.8) * 0.012 + bw * 4) * 0.05; // taut panel with a slow billow
    for (const [x0, y0, ux, uy, L, w0, A] of C) {
      const rx = x - x0, ry = y - y0, t = rx * ux + ry * uy; if (t < 0 || t > L) continue;
      const q = (rx * uy - ry * ux + wv) / (w0 * (1 + 1.5 * t / L)); if (q > 3 || q < -3) continue;
      const e = Math.exp(-q * q); sh += A * (1 - t / L) * (q * e * 1.6 - e * 0.6); // one flank catches the light, the fold itself darkens
    }
    const d2 = (x - lx) ** 2 + (y - ly) ** 2, L = o.lamp * Math.exp(-d2 / (2 * sig * sig));
    let tex = 1 + (N.f(x * 1.3, y * 1.3) - 0.5) * 0.06;
    if (o.ripstop) tex *= (x % 6 < 0.9 || y % 6 < 0.9) ? 0.92 : 1;
    if (o.canvas) tex *= 1 + Math.sin(x * 2.6) * Math.sin(y * 2.6) * 0.04 + (N.f(x * 0.4, y * 3) - 0.5) * 0.06;
    return o.base.map((b, i) => b * sh * tex * (0.32 + 0.9 * L) + o.light[i] * L * (o.glow ? 0.22 : 0.08) * sh);
  });
  g.lineCap = 'round';
  if (o.dome) { // pole sleeves crossing at the apex
    const ax = W * 0.55, ay = H * 0.08;
    for (const [ex, ey] of [[-0.1, 1.05], [1.15, 0.95], [-0.2, 0.35], [1.2, 0.3]]) {
      g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo((ax + ex * W) / 2 + (ex < 0.5 ? -W * 0.15 : W * 0.15), (ay + ey * H) / 2 - H * 0.05, ex * W, ey * H);
      g.strokeStyle = 'rgba(60,20,0,.35)'; g.lineWidth = 16; g.stroke(); g.strokeStyle = 'rgba(255,190,120,.25)'; g.lineWidth = 3; g.stroke();
    }
    const hub = g.createRadialGradient(ax, ay, 2, ax, ay, 26); hub.addColorStop(0, 'rgba(40,14,0,.7)'); hub.addColorStop(1, 'rgba(40,14,0,0)'); g.fillStyle = hub; g.fillRect(ax - 30, ay - 30, 60, 60);
  }
  if (o.bell) { // centre pole and seams fanning out from the top
    const ax = W * 0.5, ay = -H * 0.05;
    for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + i * W * 0.32, H * 1.05); g.strokeStyle = 'rgba(80,60,30,.22)'; g.lineWidth = 3; g.stroke(); g.strokeStyle = 'rgba(255,230,190,.12)'; g.lineWidth = 1; g.stroke(); }
    const p = g.createLinearGradient(ax - 7, 0, ax + 7, 0); p.addColorStop(0, '#3a2414'); p.addColorStop(0.45, '#8a5a34'); p.addColorStop(1, '#2a180c');
    g.fillStyle = p; g.fillRect(ax - 6, 0, 12, H);
  }
  if (o.seam) { // flat-felled seam with stitching
    const x0 = W * 0.62; g.beginPath(); g.moveTo(x0, 0); g.bezierCurveTo(x0 - 10, H * 0.3, x0 + 14, H * 0.6, x0 - 4, H);
    g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 9; g.stroke(); g.strokeStyle = 'rgba(255,220,170,.16)'; g.lineWidth = 1.2; g.setLineDash([3, 3]); g.stroke(); g.setLineDash([]);
  }
  if (o.dew) for (let i = 0; i < 500; i++) { const x = N.r() * W, y = N.r() * H, r = 0.4 + N.r() ** 3 * 2.4; g.fillStyle = 'rgba(200,220,255,' + (0.15 + N.r() * 0.35) + ')'; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); }
  if (o.shadows) for (let i = 0; i < 140; i++) { // drops on the outer skin, seen as soft shadows from inside
    const x = N.r() * W, y = N.r() * H, r = 2 + N.r() ** 2 * 9, s = g.createRadialGradient(x, y, 0, x, y, r * 1.6);
    s.addColorStop(0, 'rgba(10,14,12,.55)'); s.addColorStop(0.6, 'rgba(10,14,12,.25)'); s.addColorStop(1, 'rgba(10,14,12,0)'); g.fillStyle = s; g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
    if (N.r() < 0.2) { g.fillStyle = 'rgba(10,14,12,.12)'; g.fillRect(x - r * 0.3, y, r * 0.6, 20 + N.r() * 60); }
  }
}

// ── zinc: corrugated sheet ────────────────────────────────────────────────
const ZINC = [
  { base: [148, 158, 170], spec: [225, 236, 250], p: 22, rust: 0, streak: 0.25, light: 0.6, seam: 0.56, rows: [0.06, 0.53, 0.94], every: 2 },                    // new galvanized, cool night light
  { base: [116, 120, 122], spec: [205, 208, 210], p: 18, rust: 0.12, streak: 0.7, spangle: 1, light: 0.5, seam: 0.36, rows: [0.33, 0.8], every: 3 },     // weathered, spangle and water stains
  { base: [120, 66, 38], spec: [210, 140, 92], p: 20, rust: 1, streak: 0.5, light: 0.45, seam: 0.72, rows: [0.18, 0.69], every: 2 },                      // rusted through
  { base: [44, 74, 56], spec: [130, 180, 150], p: 26, rust: 0.4, paint: 1, streak: 0.4, light: 0.5, rows: [0.12, 0.47, 0.83], every: 2 },           // painted green, chipped
  { base: [34, 36, 40], spec: [255, 168, 88], p: 20, rust: 0.05, streak: 0.3, wet: 1, lamp: [0.68, 0.12], seam: 0.46, rows: [0.43], every: 3 },     // wet at night under a street lamp
];
function zinc(g, W, H, v, N) {
  const o = ZINC[v - 1], TAU = 6.2832, rustC = [[70, 32, 16], [150, 72, 30], [196, 112, 52]];
  field(g, W, H, 1, (x, y) => {
    const wob = (N.f(0.3, y * 0.004) - 0.5) * 6, ph = (x + wob) / o.p * TAU, s = Math.sin(ph);
    let diff = 0.5 + 0.38 * Math.sin(ph + 0.9), spec = Math.pow(Math.max(0, Math.sin(ph + 1.25)), 18) * (o.light || 0.5);
    if (o.wet) { const lx = o.lamp[0] * W, ly = o.lamp[1] * H, dx = (x - lx) / (W * 0.35), dy = (y - ly) / (H * 0.7); spec = Math.pow(Math.max(0, Math.sin(ph + 1.1)), 10) * Math.exp(-dx * dx - dy * dy) * 1.6 + Math.pow(Math.max(0, Math.sin(ph + 1.1)), 30) * 0.12; diff *= 0.7; }
    let c = mix(o.base, o.base.map((b) => b * 1.08), N.fbm(x * 0.01, y * 0.01, 3));
    if (o.spangle) c = c.map((b) => b * (0.94 + Math.floor(N.f(x * 0.09, y * 0.09) * 5) / 5 * 0.12));
    const streak = (N.fbm(x * 0.35, y * 0.004, 3) - 0.45) * o.streak, sy = o.seam ? y - H * o.seam : 99, overlap = sy >= 0 && sy < 7 ? 0.5 + 0.5 * sy / 7 : sy > -1.5 && sy < 0 ? 1.18 : 1; // the upper sheet throws a soft shadow and catches light on its edge
    let m = 0;
    if (o.rust) { const valley = 0.5 - 0.5 * Math.sin(ph + 0.9), run = N.fbm(x * 0.05, y * 0.003, 3); m = sstep(0.62 - o.rust * 0.4, 0.7 - o.rust * 0.3, N.fbm(x * 0.012, y * 0.009, 5) + (valley - 0.5) * 0.18 + (run - 0.5) * 0.22 + Math.max(0, streak) * 0.5); const rc = mix(rustC[0], mix(rustC[1], rustC[2], N.f(x * 0.08, y * 0.08)), N.fbm(x * 0.03, y * 0.03, 4)); c = mix(c, rc, m); }
    if (o.paint) { const chip = sstep(0.6, 0.63, N.fbm(x * 0.03, y * 0.03, 5)); c = mix(c, [150, 150, 145], chip * (1 - m)); }
    const sc = mix(o.spec, [255, 200, 150], m * 0.5);
    return c.map((b, i) => clamp((b * diff * (1 - Math.max(0, streak) * 0.5) + sc[i] * spec * (1 - m * 0.7)) * overlap, 0, 255));
  });
  for (const yy of o.rows) for (let x = (o.p * 0.75) % o.p; x < W; x += o.p * o.every) { // screws on the ridges
    const y = yy * H; g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(x + 0.6, y + 0.8, 3.2, 0, 6.283); g.fill();
    g.fillStyle = o.rust > 0.5 ? '#6b3b1e' : '#9aa0a6'; g.beginPath(); g.arc(x, y, 2.8, 0, 6.283); g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(x - 0.8, y - 0.8, 1, 0, 6.283); g.fill();
    if (o.rust) { const r = g.createLinearGradient(0, y, 0, y + 50); r.addColorStop(0, 'rgba(120,52,20,.55)'); r.addColorStop(1, 'rgba(120,52,20,0)'); g.fillStyle = r; g.fillRect(x - 1.5, y + 2, 3, 50); }
  }
  if (o.wet) for (let i = 0; i < 260; i++) { const x = N.r() * W, y = N.r() * H, r = 0.6 + N.r() ** 2 * 3.4; bead(g, x, y, r, 0.6); }
}

// ── glass: a rainy window, lights blurred behind it ───────────────────────
const GLASS = [
  { sky: [[6, 8, 18], [34, 26, 30]], lights: [[255, 190, 90], [255, 228, 160], [255, 128, 60]], n: 46, size: [6, 28], band: [0.45, 0.95], fog: 0.14, drops: 420 },
  { sky: [[18, 4, 8], [46, 10, 16]], lights: [[255, 36, 48], [255, 96, 120], [255, 210, 210]], n: 24, size: [16, 54], band: [0.1, 0.95], fog: 0.2, drops: 380 },
  { sky: [[8, 22, 54], [34, 64, 104]], lights: [[200, 222, 255], [255, 248, 228]], n: 16, size: [3, 10], band: [0.55, 0.8], fog: 0.1, drops: 360, trees: 1 },
  { sky: [[12, 10, 8], [40, 30, 20]], lights: [[255, 40, 30], [255, 60, 40], [255, 214, 150]], n: 16, size: [8, 30], band: [0.7, 0.95], fog: 0.12, drops: 320, lamp: 1 },
  { sky: [[150, 160, 172], [92, 100, 112]], lights: [], n: 0, size: [0, 0], band: [0, 1], fog: 0.22, drops: 640, small: 1 },
];
function glass(g, W, H, v, N) {
  const o = GLASS[v - 1];
  field(g, W, H, 0.5, (x, y) => {
    let c = mix(o.sky[0], o.sky[1], y / H); c = c.map((b) => b * (0.9 + N.fbm(x * 0.006, y * 0.006, 3) * 0.2));
    if (o.trees) { const t = sstep(1.0, 1.06, N.fbm(x * 0.012, y * 0.01, 4) + (y / H) * 0.85); c = mix(c, [4, 8, 12], t); }
    return c;
  });
  g.globalCompositeOperation = 'lighter';
  const bok = (x, y, r, col, a) => { const b = g.createRadialGradient(x, y, 0, x, y, r); b.addColorStop(0, rgba(col, a)); b.addColorStop(0.75, rgba(col, a * 0.85)); b.addColorStop(1, rgba(col, 0)); g.fillStyle = b; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); };
  for (let i = 0; i < o.n; i++) {
    const x = N.r() * W, y = (o.band[0] + N.r() * (o.band[1] - o.band[0])) * H, r = o.size[0] + N.r() ** 2 * (o.size[1] - o.size[0]), col = o.lights[Math.floor(N.r() * o.lights.length)];
    bok(x, y, r, col, 0.18 + N.r() * 0.3);
  }
  if (o.lamp) { bok(W * 0.7, H * 0.18, 90, [255, 170, 70], 0.45); bok(W * 0.7, H * 0.18, 30, [255, 230, 180], 0.6); }
  g.globalCompositeOperation = 'source-over';
  const bg = snapshot(g, W, H);
  g.fillStyle = 'rgba(200,210,220,' + o.fog + ')'; g.fillRect(0, 0, W, H); // condensation on the glass
  for (let i = 0; i < 6; i++) { // run-off trails clear the fog
    let x = N.r() * W, y = N.r() * H * 0.4; g.save(); g.beginPath(); g.moveTo(x, y);
    const pts = []; for (let yy = y; yy < H; yy += 8) { x += (N.r() - 0.5) * 3; pts.push([x, yy]); }
    pts.forEach(([a, b]) => g.lineTo(a + 1.6, b)); pts.reverse().forEach(([a, b]) => g.lineTo(a - 1.6, b)); g.clip(); g.globalAlpha = 0.6; g.drawImage(bg, 0, 0, W, H); g.restore();
  }
  for (let i = 0; i < o.drops; i++) {
    const r = o.small ? 0.8 + N.r() ** 2.5 * 5 : 0.8 + N.r() ** 3 * 9;
    lensDrop(g, bg, N.r() * W, N.r() * H, r, 0.85 + N.r() * 0.3);
  }
}

// ── leaves ────────────────────────────────────────────────────────────────
const LEAF = [
  { bg: [6, 12, 8], hue: [118, 145], sat: [28, 42], lum: [12, 28], len: [70, 130], w: 0.42, n: 80, gloss: 0.55, drops: 90 },
  { bg: [10, 28, 12], hue: [95, 120], sat: [45, 62], lum: [22, 42], len: [60, 110], w: 0.5, n: 90, gloss: 0.4, drops: 120 },
  { bg: [22, 22, 24], hue: [12, 38], sat: [55, 80], lum: [24, 44], len: [46, 84], w: 0.62, n: 46, gloss: 0.3, drops: 110, ground: 1 },
  { bg: [6, 10, 14], hue: [172, 198], sat: [16, 28], lum: [16, 32], len: [80, 140], w: 0.46, n: 60, gloss: 0.6, drops: 70 },
  { bg: [4, 10, 6], hue: [96, 128], sat: [40, 58], lum: [16, 38], n: 110, drops: 170, blades: 1 },
];
// Leaves, variant 2: hydrangea after Pexels photo 18147219 (Rodion Kutsaiev). Broad serrated leaves,
// quilted between curving veins, glossy and wet, fanning out from one stem on a black ground.
// Each leaf is painted per pixel in its own frame (u along the midrib, v across), then rotated into place.
const HYD = [ // base x, y → tip x, y in a 234×506 tile, half width, bend, light 0-1, sharpness 0-1
  [-14, 110, 84, -70, 82, 0.12, 0.3, 0.6], [252, 128, 168, 48, 32, 0.1, 0.32, 0.6], [146, -14, 182, 50, 24, -0.1, 0.5, 0.7],
  [240, -10, 196, 52, 34, 0.1, 0.25, 0.55], [92, 102, 8, 82, 22, 0.12, 0.5, 0.75], [92, 100, 48, 66, 22, -0.1, 0.42, 0.7],
  [92, 180, -26, 232, 66, 0.1, 0.42, 0.85], [180, 256, 110, 66, 74, 0.1, 0.88, 1], [172, 266, 62, 312, 44, -0.16, 0.6, 0.95],
  [158, 298, 50, 464, 58, 0.08, 0.45, 0.95], [186, 268, 250, 436, 54, -0.1, 0.95, 1], [182, 262, 224, 218, 17, 0.1, 0.8, 1],
  [252, 520, 206, 418, 42, 0.1, 0.3, 0.8],
];
function hydrangea(g, W0, H0, N) { // composed for a 234×506 tile; other sizes get it scaled to cover, centred
  const k = Math.max(W0 / 234, H0 / 506), W = 234, H = 506;
  g.fillStyle = 'rgb(2,6,4)'; g.fillRect(0, 0, W0, H0); g.save(); g.translate((W0 - W * k) / 2, (H0 - H * k) / 2); g.scale(k, k);
  g.save(); g.filter = 'blur(7px)'; // leaves far behind, out of focus
  for (let i = 0; i < 9; i++) {
    const x = N.r() * W, y = H * (0.25 + N.r() * 0.8), r = 40 + N.r() * 50;
    g.fillStyle = 'rgba(' + (6 + N.r() * 8) + ',' + (30 + N.r() * 18) + ',' + (22 + N.r() * 10) + ',.75)'; g.beginPath(); g.ellipse(x, y, r, r * 0.55, N.r() * 3.14, 0, 6.283); g.fill();
  }
  g.restore();
  const hub = [183, 264]; // the stem the front leaves grow from
  g.lineCap = 'round';
  const stem = (pts, w) => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); g.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]); g.strokeStyle = '#1d5a26'; g.lineWidth = w; g.stroke(); g.strokeStyle = 'rgba(160,220,110,.35)'; g.lineWidth = w * 0.3; g.stroke(); };
  stem([[250, 240], [215, 252], hub], 4); stem([hub, [168, 282], [156, 300]], 3);
  const Lx = 0.5, Ly = -0.62, Lz = 0.6, S = 2; // light from the upper right
  for (const [bx, by, tx, ty, hw0, bend, light, sharp] of HYD) {
    const hw = hw0 * 1.15;
    const dx = tx - bx, dy = ty - by, L = Math.hypot(dx, dy), th = Math.atan2(-dx, dy), ux = dx / L, uy = dy / L, vx = Math.cos(th), vy = Math.sin(th);
    const lu = Lx * ux + Ly * uy, lv = Lx * vx + Ly * vy, mB = bend * L / 4;
    const x0 = -hw + Math.min(0, mB) - 3, x1 = hw + Math.max(0, mB) + 3, cw = Math.ceil((x1 - x0) * S), ch = Math.ceil((L + 6) * S);
    const c = document.createElement('canvas'); c.width = cw; c.height = ch; const cx = c.getContext('2d'), im = cx.createImageData(cw, ch), d = im.data;
    const sp = L / 10, P = 0.07 * hw + 2.6, dep = 0.025 * hw + 0.8, sd = N.r() * 50;
    const dark = mix([2, 20, 18], [8, 50, 28], light), lit = mix([12, 62, 42], [62, 150, 38], light); // mostly deep blue-green, bright only where the light lands
    const width = (t) => t <= 0 || t >= 1 ? 0 : hw * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.78)), 0.85);
    const mid = (u) => { const t = u / L; return mB * 4 * t * (1 - t); };
    const hgt = (u, w, vv) => { // height of the blade: bulges between veins, fine vein net, edges curling down
      const a = Math.abs(vv), ph = (u - 0.9 * a - 0.6 * a * a / hw) / sp, fr = ph - Math.floor(ph);
      const quilt = Math.sin(Math.PI * fr) * Math.sin(Math.PI * Math.min(1, a / Math.max(w, 1)));
      const net = 1 - Math.abs(2 * N.f(u * 0.2 + sd, vv * 0.2) - 1);
      return quilt * 0.55 - sstep(0.86, 1, net) * 0.2 - (a / Math.max(w, 1)) ** 2 * hw * 0.1 - 0.5 * Math.exp(-vv * vv / 1.4);
    };
    for (let j = 0; j < ch; j++) {
      const u = j / S - 3, t = u / L, w = width(t), m = mid(u); if (w <= 0) continue;
      for (let i = 0; i < cw; i++) {
        const vv = x0 + i / S - m, a = Math.abs(vv);
        const e = w - a - dep * (1 - ((u / P + (vv > 0 ? 0.37 : 0)) % 1)); if (e <= -0.5) continue; // serrated edge, teeth pointing to the tip
        const h0 = hgt(u, w, vv), hu = hgt(u + 0.5, w, vv) - h0, hv = hgt(u, w, vv + 0.5) - h0;
        let nx = -hv * 2.2, ny = -hu * 2.2, nz = 1; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
        const dif = clamp(nx * lv + ny * lu + nz * Lz), hx = lv, hy = lu, hz = Lz + 1, hl = Math.hypot(hx, hy, hz);
        const spec = Math.pow(clamp((nx * hx + ny * hy + nz * hz) / hl), 26) * (0.35 + light * 0.75);
        const ph = (u - 0.9 * a - 0.6 * a * a / hw) / sp, fr = ph - Math.floor(ph), dv = Math.min(fr, 1 - fr) * sp / Math.hypot(1, 0.9 + 1.2 * a / hw);
        const vein = Math.exp(-((dv / 0.45) ** 2)) * sstep(0.5, 3, a) * 0.35 + Math.exp(-vv * vv / 0.9); // secondary veins and the midrib read lighter
        const tone = 0.85 + (N.fbm(u * 0.03 + sd, vv * 0.03, 2) - 0.5) * 0.5;
        const sx = bx + ux * u + vx * (vv + m), sy = by + uy * u + vy * (vv + m), pool = Math.exp(-((sx - 165) ** 2 + (sy - 140) ** 2) / 12000) + 0.9 * Math.exp(-((sx - 228) ** 2 + (sy - 335) ** 2) / 6000);
        let col = mix(dark, lit, clamp(dif * tone * (0.35 + 1.1 * pool)) ** 1.5);
        col = col.map((b, k) => b * (e < 1.2 ? 0.7 : 1) + [18, 34, 10][k] * vein * (0.2 + light * 0.6) + [190, 235, 150][k] * spec);
        const o = (j * cw + i) * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255 * clamp(e + 0.5) * (0.55 + 0.45 * sharp);
      }
    }
    cx.putImageData(im, 0, 0);
    g.save(); g.translate(bx, by); g.rotate(th); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 12; g.shadowOffsetY = 4;
    if (sharp < 0.7) g.filter = 'blur(' + ((0.7 - sharp) * 4).toFixed(1) + 'px)';
    g.drawImage(c, x0, -3, cw / S, ch / S); g.restore();
    const nd = Math.round(L * hw * 0.01 * (0.3 + light)); // rain drops sitting on this leaf
    for (let k = 0; k < nd; k++) {
      const u = 6 + N.r() * (L - 12), w = width(u / L) * 0.88, vv = (N.r() * 2 - 1) * w, sx = bx + ux * u + vx * (vv + mid(u)), sy = by + uy * u + vy * (vv + mid(u));
      leafDrop(g, sx, sy, 0.5 + N.r() ** 2.5 * 3, mix(dark, lit, 0.35 + light * 0.4));
    }
  }
  g.restore();
}
function leafDrop(g, x, y, r, c) { // a bead on a leaf: a little lens, dark on the side of the light, bright crescent opposite
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x - r * 0.2, y + r * 0.3, r, r * 0.9, 0, 0, 6.283); g.fill();
  const b = g.createLinearGradient(x + r * 0.5, y - r, x - r * 0.5, y + r); b.addColorStop(0, rgba(c.map((v) => v * 0.45))); b.addColorStop(1, rgba(c.map((v) => Math.min(255, v * 1.7 + 30))));
  g.fillStyle = b; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
  if (r > 0.9) { g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(x + r * 0.32, y - r * 0.38, r * 0.22, 0, 6.283); g.fill(); }
}
function leaves(g, W, H, v, N) {
  if (v === 2) return hydrangea(g, W, H, N);
  const o = LEAF[v - 1], R = (a) => a[0] + N.r() * (a[1] - a[0]);
  if (o.ground) field(g, W, H, 1, (x, y) => { const n = N.f(x * 0.9, y * 0.9) * 0.5 + N.fbm(x * 0.01, y * 0.01, 4); const wet = sstep(0.55, 0.7, N.fbm(x * 0.004 + 9, y * 0.004, 3)); return o.bg.map((b) => b * (0.6 + n * 0.8) + wet * 26); });
  else { g.fillStyle = rgba(o.bg); g.fillRect(0, 0, W, H); }
  const hsl = (h, s, l) => 'hsl(' + h + ' ' + s + '% ' + l + '%)';
  for (let i = 0; i < o.n; i++) {
    const depth = i / o.n, h = R(o.hue), s = R(o.sat), l = R(o.lum) * (0.55 + depth * 0.6);
    g.save(); g.translate(N.r() * W * 1.2 - W * 0.1, N.r() * H * 1.1 - H * 0.05); g.rotate(N.r() * 6.283);
    if (o.blades) { // long grass blade
      const len = 160 + N.r() * 380, w = 4 + N.r() * 7, bend = (N.r() - 0.5) * len * 0.5;
      g.beginPath(); g.moveTo(0, -w / 2); g.quadraticCurveTo(len * 0.5, bend - w / 2, len, bend * 1.4); g.quadraticCurveTo(len * 0.5, bend + w / 2, 0, w / 2); g.closePath();
      const gr = g.createLinearGradient(0, -w, 0, w); gr.addColorStop(0, hsl(h, s, l * 0.7)); gr.addColorStop(0.5, hsl(h, s, l * 1.35)); gr.addColorStop(1, hsl(h, s, l * 0.6));
      g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, bend, len, bend * 1.4); g.stroke();
      g.restore(); continue;
    }
    const len = R(o.len) * (0.8 + depth * 0.4), w = len * o.w * (0.85 + N.r() * 0.3);
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 14; g.shadowOffsetY = 4;
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(len * 0.25, -w * 0.62, len * 0.7, -w * 0.5, len, 0); g.bezierCurveTo(len * 0.72, w * 0.52, len * 0.28, w * 0.6, 0, 0); g.closePath();
    const gr = g.createLinearGradient(0, -w / 2, 0, w / 2); gr.addColorStop(0, hsl(h, s, l * 1.25)); gr.addColorStop(0.48, hsl(h, s * 1.1, l)); gr.addColorStop(1, hsl(h + 6, s, l * 0.62));
    g.fillStyle = gr; g.fill(); g.shadowColor = 'transparent';
    g.save(); g.clip();
    const gl = g.createLinearGradient(0, -w / 2, len * 0.3, w * 0.1); gl.addColorStop(0, 'rgba(255,255,255,' + o.gloss * 0.45 + ')'); gl.addColorStop(0.5, 'rgba(255,255,255,0)'); g.fillStyle = gl; g.fillRect(0, -w, len, w * 2);
    g.strokeStyle = hsl(h, s * 0.6, Math.min(80, l * 1.9)); g.globalAlpha = 0.55; g.lineWidth = Math.max(0.8, w * 0.035);
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, -w * 0.04, len, 0); g.stroke();
    g.lineWidth = Math.max(0.5, w * 0.015); g.globalAlpha = 0.3;
    for (let k = 1; k < 8; k++) { const t = k / 8 * len; for (const sgn of [-1, 1]) { g.beginPath(); g.moveTo(t, 0); g.quadraticCurveTo(t + len * 0.08, sgn * w * 0.22, t + len * 0.14, sgn * w * 0.42); g.stroke(); } }
    g.restore(); g.globalAlpha = 1; g.restore();
  }
  for (let i = 0; i < o.drops; i++) bead(g, N.r() * W, N.r() * H, 0.8 + N.r() ** 2.2 * 5.5, 0.85);
}

// ── umbrella: looking up from underneath ──────────────────────────────────
const UMB = [
  { col: [[24, 24, 28]], back: [110, 116, 130], spots: 1 },
  { clear: 1 },
  { col: [[178, 18, 26]], back: [255, 150, 90], glow: 1.4, spots: 1 },
  { col: [[206, 44, 44], [232, 142, 30], [228, 200, 40], [62, 150, 72], [40, 112, 190], [112, 62, 160]], back: [235, 235, 235], spots: 1 },
  { col: [[22, 34, 70], [226, 220, 204]], back: [210, 214, 222], spots: 1 },
];
function umbrella(g, W, H, v, N) {
  const o = UMB[v - 1], cx = W * 0.52, cy = H * 0.34, n = o.col ? (o.col.length > 2 ? o.col.length : 8) : 8, TAU = 6.2832;
  if (o.clear) { glass(g, W, H, 1, N); g.fillStyle = 'rgba(220,230,240,.08)'; g.fillRect(0, 0, W, H); }
  else field(g, W, H, 1, (x, y) => {
    const dx = x - cx, dy = y - cy, a = (Math.atan2(dy, dx) + TAU) % TAU, r = Math.hypot(dx, dy), u = (a / TAU * n) % 1, idx = Math.floor(a / TAU * n);
    const bulge = Math.sin(u * Math.PI), col = o.col[idx % o.col.length];
    const lit = (0.35 + 0.65 * Math.pow(bulge, 0.7)) * (0.55 + 0.45 * Math.min(1, r / (H * 0.5))) * (o.glow ? 0.7 + o.glow * Math.exp(-((x - W * 0.8) ** 2 + (y - H * 0.1) ** 2) / (2 * (W * 0.6) ** 2)) : 1);
    const weave = 1 + (N.f(x * 1.2, y * 1.2) - 0.5) * 0.06;
    return col.map((b, i) => clamp(b * lit * weave + o.back[i] * 0.06 * bulge * lit, 0, 255));
  });
  if (o.spots) for (let i = 0; i < 160; i++) { // rain on top of the canopy, seen through it
    const x = N.r() * W, y = N.r() * H, r = 1.5 + N.r() ** 2 * 6, s = g.createRadialGradient(x, y, 0, x, y, r * 1.5);
    s.addColorStop(0, 'rgba(0,0,0,.35)'); s.addColorStop(0.7, 'rgba(0,0,0,.12)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
    g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, 6.283); g.fill();
  }
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) { // ribs and their stretchers
    const a = i / n * TAU, ex = cx + Math.cos(a) * H * 1.2, ey = cy + Math.sin(a) * H * 1.2, sx = cx + Math.cos(a) * H * 0.2, sy = cy + Math.sin(a) * H * 0.2;
    g.strokeStyle = o.clear ? 'rgba(220,226,232,.75)' : 'rgba(0,0,0,.55)'; g.lineWidth = o.clear ? 1.6 : 2.6; g.beginPath(); g.moveTo(cx, cy); g.lineTo(ex, ey); g.stroke();
    g.strokeStyle = o.clear ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.14)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(cx + 1, cy); g.lineTo(ex + 1, ey); g.stroke();
    g.strokeStyle = 'rgba(20,20,22,.8)'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(cx, cy + 46); g.lineTo(sx, sy); g.stroke();
  }
  const shaft = g.createLinearGradient(cx - 8, 0, cx + 8, 0); shaft.addColorStop(0, '#111'); shaft.addColorStop(0.4, '#5a5a60'); shaft.addColorStop(1, '#0c0c0e');
  g.fillStyle = shaft; g.beginPath(); g.moveTo(cx - 3, cy); g.lineTo(cx + 3, cy); g.lineTo(cx + 9, H); g.lineTo(cx - 9, H); g.closePath(); g.fill();
  const hub = g.createRadialGradient(cx - 2, cy - 2, 1, cx, cy, 10); hub.addColorStop(0, '#9a9aa2'); hub.addColorStop(1, '#151517'); g.fillStyle = hub; g.beginPath(); g.arc(cx, cy, 9, 0, 6.283); g.fill();
  g.fillStyle = '#222'; g.beginPath(); g.arc(cx, cy + 46, 6, 0, 6.283); g.fill();
}

// ── pond: water from above, rain rings on it ──────────────────────────────
const POND = [
  { deep: [6, 12, 12], sky: [36, 50, 48], rings: 22, pads: 'lettuce', np: 6 },
  { deep: [3, 3, 5], sky: [22, 22, 28], rings: 28, lamp: [0.62, 0.3, [255, 176, 86]] },
  { deep: [22, 38, 18], sky: [92, 112, 70], rings: 22, foliage: 1 },
  { deep: [5, 14, 8], sky: [30, 44, 34], rings: 12, pads: 'lily', np: 16 },
  { deep: [16, 16, 18], sky: [150, 150, 156], rings: 30, mono: 1 },
];
// Pond, variant 3: after Pexels photo 33675663 (ning wong). Shallow water seen close up and slightly out of focus:
// a few wide, wobbly ring sets, pale sky and dark foliage mirrored on the crests, olive bottom showing through the middle.
const PR3 = [ // ring sets in a 234×506 tile: centre x, y, inner and outer radius, wavelength, strength
  [100, 75, 8, 118, 18, 1.8], [196, 306, 4, 58, 13, 1.6], [121, 400, 2, 18, 7, 1.2],
  [30, 330, 20, 70, 12, 0.35], [228, 170, 10, 50, 11, 0.4], [60, 470, 15, 60, 12, 0.45], [205, 470, 10, 45, 10, 0.35],
];
function pondRain(g, W0, H0, N) { // composed for 234×506, scaled to cover other sizes
  const k = Math.max(W0 / 234, H0 / 506), ox = (W0 - 234 * k) / 2, oy = (H0 - 506 * k) / 2;
  const rings = PR3.slice(); // plus many small, faint ring fragments: the photo's surface is never calm anywhere
  for (let i = 0; i < 26; i++) rings.push([N.r() * 234, N.r() * 506, 0, 12 + N.r() * 30, 5 + N.r() * 4, 0.25 + N.r() * 0.3]);
  const hgt = (x, y) => {
    const wx = x + (N.fbm(x * 0.025, y * 0.022, 3) - 0.5) * 20, wy = y + (N.fbm(x * 0.025 + 7, y * 0.022 + 3, 3) - 0.5) * 20; // rings smear and wobble
    let h = (N.fbm(x * 0.05, y * 0.045, 4) - 0.5) * 1.6;
    for (const [cx, cy, r0, r1, lam, A] of rings) {
      const d = Math.hypot(wx - cx, wy - cy); if (d > r1 + lam) continue;
      const ph = d / lam * 6.283;
      h += A * sstep(r0 - lam, r0 + lam, d) * (1 - sstep(r1 - lam * 2, r1 + lam, d)) * Math.sin(ph) * (0.6 + 0.4 * (1 - d / (r1 + lam)));
    }
    return h;
  };
  const sky = (x, y) => { const f = N.fbm(x * 0.018 + 3, y * 0.014, 4); return mix(mix([30, 40, 26], [112, 126, 100], sstep(0.3, 0.6, f)), [206, 218, 196], sstep(0.66, 0.78, f)); };
  const bed = (x, y) => { const m = N.fbm(x * 0.02 + 11, y * 0.02, 4); return mix(mix([46, 52, 24], [116, 118, 44], m), [154, 150, 58], sstep(0.6, 0.74, N.fbm(x * 0.05, y * 0.04 + 5, 3)) * 0.7); };
  field(g, W0, H0, 0.5, (X, Y) => {
    const x = (X - ox) / k, y = (Y - oy) / k, h = hgt(x, y), nx = hgt(x + 1, y) - h, ny = hgt(x, y + 1) - h, sl = Math.hypot(nx, ny);
    const R = clamp(0.62 - 0.5 * Math.exp(-(((y - 215) / 60) ** 2)) + sl * 0.35); // the middle band looks through to the olive bottom
    const c = mix(bed(x - nx * 8, y - ny * 8), sky(x + nx * 30, y + ny * 30), R);
    const spec = Math.pow(clamp(-nx * 0.6 - ny * 0.8), 2) * 110, cool = sstep(330, 506, y) * 0.55, gy = (c[0] + c[1] + c[2]) / 3; // the lower part turns grey and silvery, as in the photo
    return c.map((v, i) => clamp(v * (1 - cool) + (gy * 0.9 + [0, 6, 2][i]) * cool + spec, 0, 255));
  });
  const snap = snapshot(g, W0, H0), b = document.createElement('canvas'); b.width = snap.width; b.height = snap.height; // focus falls off toward the bottom
  g.save(); g.filter = 'blur(' + (1.2 * k) + 'px)'; g.drawImage(snap, 0, 0, W0, H0); g.restore();
  const bx = b.getContext('2d'); bx.filter = 'blur(' + (4 * snap.k) + 'px)'; bx.drawImage(snap, 0, 0); bx.filter = 'none';
  bx.globalCompositeOperation = 'destination-in'; const m = bx.createLinearGradient(0, oy + 320 * k * snap.k, 0, oy + 506 * k * snap.k); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, 'rgba(0,0,0,0.85)'); bx.fillStyle = m; bx.fillRect(0, 0, b.width, b.height);
  g.drawImage(b, 0, 0, W0, H0);
}
function pond(g, W, H, v, N) {
  if (v === 3) return pondRain(g, W, H, N);
  const o = POND[v - 1], R = [], w = Math.ceil(W) + 2, hh = Math.ceil(H) + 2, A = new Float32Array(w * hh);
  for (let i = 0; i < o.rings; i++) R.push([N.r() * W, N.r() * H, 4 + N.r() * 46, 5 + N.r() * 4, 0.4 + N.r() * 0.6]);
  for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) A[j * w + i] = (N.fbm(i * 0.02, j * 0.02, 3) - 0.5) * 0.4;
  for (const [cx, cy, r0, lam, a0] of R) { // each drop leaves two or three rings, fainter as they spread
    const amp = a0 * (1 - r0 / 60), x0 = Math.max(0, Math.floor(cx - r0 - lam * 2)), x1 = Math.min(w - 1, Math.ceil(cx + r0 + lam * 2)), y0 = Math.max(0, Math.floor(cy - r0 - lam * 2)), y1 = Math.min(hh - 1, Math.ceil(cy + r0 + lam * 2));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const d = Math.hypot(i - cx, j - cy) - r0; if (d > -lam * 3 && d < lam * 1.5) A[j * w + i] += amp * Math.exp(-((d / lam / 1.1) ** 2)) * Math.sin(d / lam * 6.283); }
  }
  field(g, W, H, 1, (x, y) => {
    const k = Math.round(y) * w + Math.round(x), h = A[k], nx = A[k + 1] - h, ny = A[k + w] - h;
    let sky = o.sky; if (o.foliage) sky = mix([30, 50, 20], [150, 170, 140], sstep(0.45, 0.6, N.fbm(x * 0.008 + nx * 0.5, y * 0.008 + ny * 0.5, 4)));
    const fres = clamp(0.45 + (N.fbm(x * 0.004, (y + ny * 30) * 0.004, 3) - 0.5) * 0.6 - ny * 1.2 - nx * 0.3);
    let c = mix(o.deep, sky, fres);
    if (o.lamp) { const [lx, ly, lc] = o.lamp, dx = (x - lx * W + nx * 60) / (W * 0.18), dy = (y - ly * H + ny * 60) / (H * 0.3); c = mix(c, lc, clamp(Math.exp(-dx * dx - dy * dy) * 1.2)); }
    const spec = Math.pow(clamp(-ny * 2 - nx * 0.7), 3) * (o.mono ? 150 : 90);
    c = c.map((b) => clamp(b + spec, 0, 255));
    return o.mono ? [c[1], c[1], c[1] + 2] : c;
  });
  if (!o.pads) return;
  for (let i = 0; i < o.np; i++) {
    const x = N.r() * W, y = N.r() * H, r = o.pads === 'lily' ? 26 + N.r() * 34 : 14 + N.r() * 16;
    g.save(); g.translate(x, y); g.rotate(N.r() * 6.283);
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 10; g.shadowOffsetY = 3;
    if (o.pads === 'lily') { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, 0.2, 6.283 - 0.05); g.closePath(); }
    else { g.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283; g.ellipse(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, r * 0.6, r * 0.38, a, 0, 6.283); } }
    const gr = g.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r); gr.addColorStop(0, '#6f9a4a'); gr.addColorStop(0.6, '#3f6a2c'); gr.addColorStop(1, '#22401a');
    g.fillStyle = gr; g.fill(); g.shadowColor = 'transparent';
    g.strokeStyle = 'rgba(190,220,150,.25)'; g.lineWidth = 0.8;
    for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283 + 0.3; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92); g.stroke(); }
    g.restore();
    for (let k = 0; k < 3; k++) bead(g, x + (N.r() - 0.5) * r, y + (N.r() - 0.5) * r, 1 + N.r() * 2.6, 0.9);
  }
}

const PAINT = { tent, zinc, glass, leaves, umbrella, pond };
function paintSurface(g, W, H, kind, v) { (PAINT[kind] || zinc)(g, W, H, clamp(Math.round(v) || 1, 1, 5), noiseKit(kind.length * 1000 + v * 7919)); }
