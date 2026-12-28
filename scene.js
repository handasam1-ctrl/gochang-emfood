// 고창이엠푸드 로컬판매장 입체 장면
// 좌표: x=동쪽, y=북쪽(미터), 매장 건물이 원점. three.js 에서는 (x, 높이, -y)
{
const T = window.THREE, G = window.GEO;
const stage = document.getElementById('stage'), cv = document.getElementById('cv'), lay = document.getElementById('labels');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pairs = a => { const r = []; for (let i = 0; i < a.length; i += 2) r.push([a[i], a[i + 1]]); return r; };
const area = r => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const ccw = r => area(r) < 0 ? r.slice().reverse() : r;
const inside = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [d, e] = r[j]; if ((b > y) !== (e > y) && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };

/* ---------- 색칠한 면을 한 덩어리로 모으는 도구 ---------- */
class Mass {
  constructor() { this.p = []; this.n = []; this.c = []; this.k = new T.Color(); }
  tri(a, b, c, col) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map(q => q / l);
    this.k.set(col); for (const q of [a, b, c]) { this.p.push(...q); this.n.push(...n); this.c.push(this.k.r, this.k.g, this.k.b); }
  }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  box(w, h, d, col, x, z0, y, rot = 0, top) {
    const C = Math.cos(rot), S = Math.sin(rot), P = (a, b, z) => [x + a * C - b * S, z, -(y + a * S + b * C)];
    const q = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
    for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; this.quad(P(...a, z0), P(...b, z0), P(...b, z0 + h), P(...a, z0 + h), col); }
    this.quad(...q.map(k => P(...k, z0 + h)), top || col);
  }
  prism(ring, z0, z1, col, top) {
    const r = ccw(ring);
    r.forEach((a, i) => { const b = r[(i + 1) % r.length]; this.quad([a[0], z0, -a[1]], [b[0], z0, -b[1]], [b[0], z1, -b[1]], [a[0], z1, -a[1]], col); });
    if (top) this.flat(r, z1, top);
  }
  flat(ring, z, col) { const r = ccw(ring), v = r.map(p => new T.Vector2(p[0], p[1])); for (const f of T.ShapeUtils.triangulateShape(v, [])) this.tri(...f.map(i => [r[i][0], z, -r[i][1]]), col); }
  loft(r0, z0, r1, z1, col) { r0.forEach((a, i) => { const j = (i + 1) % r0.length, b = r0[j], c = r1[j], d = r1[i]; this.quad([a[0], z0, -a[1]], [b[0], z0, -b[1]], [c[0], z1, -c[1]], [d[0], z1, -d[1]], col); }); }
  mesh(cast = true) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true })); m.castShadow = cast; m.receiveShadow = true; return m;
  }
}
const grow = (ring, d) => { const r = ccw(ring), n = r.length; return r.map((p, i) => { const a = r[(i + n - 1) % n], b = r[(i + 1) % n]; const e = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]); return [(v[1] - u[1]) / l, -(v[0] - u[0]) / l]; }; const m = e(a, p), q = e(p, b), k = 1 + m[0] * q[0] + m[1] * q[1]; return [p[0] + d * (m[0] + q[0]) / k, p[1] + d * (m[1] + q[1]) / k]; }); };
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.anisotropy = 8; t.redraw = () => { draw(c.getContext('2d'), w, h); t.needsUpdate = true; }; return t; };

/* ---------- 화면 준비 ---------- */
let R;
try { R = new T.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { document.getElementById('wait').textContent = '이 기기에서는 입체 화면을 열 수 없습니다. 아래 분석 글은 그대로 읽으실 수 있습니다.'; throw e; }
R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(); scene.background = new T.Color('#bfdcea'); scene.fog = new T.Fog('#bfdcea', 900, 2600);
const cam = new T.PerspectiveCamera(38, 1, 1, 6000);
scene.add(new T.HemisphereLight('#ffffff', '#a8977f', .6));
const sun = new T.DirectionalLight('#fff1d8', .5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .25; scene.add(sun, sun.target);

const near = new T.Group(), wide = new T.Group(); scene.add(near, wide);

/* ---------- 지형 ---------- */
const field = (src, blur) => { const n = src.n; let z = src.z.slice(); for (let t = 0; t < blur; t++) { const o = z.slice(); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let s = 0, w = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const u = i + a, v = j + b; if (u >= 0 && v >= 0 && u < n && v < n) { const k = a || b ? 1 : 3; s += o[v * n + u] * k; w += k; } } z[j * n + i] = s / w; } }
  return (x, y) => { let u = (x + src.h) / (2 * src.h) * (n - 1), v = (src.h - y) / (2 * src.h) * (n - 1); u = Math.max(0, Math.min(n - 1.001, u)); v = Math.max(0, Math.min(n - 1.001, v)); const i = u | 0, j = v | 0; let f = u - i, g = v - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const q = (a, b) => z[b * n + a]; return (q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - g) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * g; }; };
const rawN = field(G.near, 1), base = rawN(0, 0);
const soft = (x, y) => { const h = rawN(x, y) - base, d = Math.hypot(x, y), k = Math.max(0, Math.min(1, (d - 105) / 130)); return h * k * k * (3 - 2 * k); };
const SEG = 100, HALF = 1000, cell = 2 * HALF / SEG, grid = new Float32Array((SEG + 1) ** 2);
for (let j = 0; j <= SEG; j++) for (let i = 0; i <= SEG; i++) grid[j * (SEG + 1) + i] = soft(-HALF + i * cell, HALF - j * cell);
const H = (x, y) => { let u = (x + HALF) / cell, v = (HALF - y) / cell; u = Math.max(0, Math.min(SEG - .001, u)); v = Math.max(0, Math.min(SEG - .001, v)); const i = u | 0, j = v | 0, f = u - i, g = v - j, q = (a, b) => grid[(j + b) * (SEG + 1) + i + a]; return f + g <= 1 ? q(0, 0) + f * (q(1, 0) - q(0, 0)) + g * (q(0, 1) - q(0, 0)) : q(1, 1) + (1 - f) * (q(0, 1) - q(1, 1)) + (1 - g) * (q(1, 0) - q(1, 1)); };
const wall = pairs(G.wall);
const ringPath = (c, r) => { c.beginPath(); for (let i = 0; i < r.length; i += 2) c[i ? 'lineTo' : 'moveTo'](r[i], r[i + 1]); };
const paint = (c, W, half, fine) => {
  const s = W / (2 * half); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#ddd2ba'; c.fillRect(0, 0, W, W);
  const q = document.createElement('canvas'), m = 100; q.width = q.height = m; const k = q.getContext('2d');
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const x = -half + (i + .5) * 2 * half / m, y = half - (j + .5) * 2 * half / m, h = rawN(x, y) - base; k.fillStyle = h > 24 ? '#7d9862' : h > 11 ? '#98ab74' : h > 5 ? '#c3c295' : '#ddd2ba'; k.fillRect(i, j, 1, 1); }
  c.imageSmoothingEnabled = true; c.drawImage(q, 0, 0, W, W);
  c.setTransform(s, 0, 0, -s, W / 2, W / 2); c.lineJoin = c.lineCap = 'round';
  ringPath(c, G.wall); c.closePath(); c.fillStyle = '#7f9d5f'; c.fill();
  c.fillStyle = '#a9c07a'; for (const r of G.green) { ringPath(c, r); c.closePath(); c.fill(); }
  c.fillStyle = '#a7a6a5'; for (const r of G.park) { ringPath(c, r); c.closePath(); c.fill(); }
  c.fillStyle = '#7db4cf'; for (const r of G.water) { ringPath(c, r); c.closePath(); c.fill(); }
  c.strokeStyle = '#7db4cf'; for (const r of G.river) { ringPath(c, r.slice(1)); c.lineWidth = r[0]; c.stroke(); }
  c.strokeStyle = '#efe6d3'; for (const r of G.foot) { ringPath(c, r); c.lineWidth = fine ? 2.4 : 1.6; c.stroke(); }
  c.strokeStyle = '#f3ede1'; for (const r of G.road) { ringPath(c, r.slice(1)); c.lineWidth = r[0] + 2.4; c.stroke(); }
  for (const r of G.road) { c.strokeStyle = r[0] === 3.2 ? '#a7a6a5' : '#c0a17b'; ringPath(c, r.slice(1)); c.lineWidth = r[0]; c.stroke(); }
  if (fine) {
    c.fillStyle = '#3f8576'; c.beginPath(); c.moveTo(-18.6, 26); c.lineTo(-13.6, 26); c.lineTo(-13, -14); c.quadraticCurveTo(-12, -19.5, 0, -21); c.lineTo(34, -26.5); c.lineTo(35, -29); c.lineTo(2, -25.6); c.quadraticCurveTo(-17, -23, -18, -14); c.closePath(); c.fill();
    c.fillStyle = '#c69a74'; c.fillRect(-13.4, -16, 5.4, 32); c.fillStyle = '#d8bfa0'; c.fillRect(-8, -20, 30, 4.6);
    c.strokeStyle = '#ffffff'; c.lineWidth = .14; for (const y of [18.5, 9, -1.5, -12]) for (let x = 27; x < 80; x += 2.6) { c.beginPath(); c.moveTo(x, y + 1.4); c.lineTo(x, y + 6); c.moveTo(x, y - 1.4); c.lineTo(x, y - 6); c.stroke(); }
    c.fillStyle = '#fff'; for (let i = 0; i < 7; i++) { c.fillRect(-25.6 + i * 1.15, -24.5, .6, 4); } for (let i = 0; i < 6; i++) c.fillRect(-19.5, -37.5 + i * 1.3, 4, .65);
  }
};
{
  const g = new T.PlaneGeometry(2 * HALF, 2 * HALF, SEG, SEG); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, grid[i]); g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshLambertMaterial({ map: canvasTex(2048, 2048, (c, w) => paint(c, w, HALF, false)) })); m.receiveShadow = true; near.add(m);
  const f = new T.PlaneGeometry(150, 150); f.rotateX(-Math.PI / 2); const n = new T.Mesh(f, new T.MeshLambertMaterial({ map: canvasTex(2048, 2048, (c, w) => paint(c, w, 75, true)) })); n.position.y = .06; n.receiveShadow = true; near.add(n);
}

/* ---------- 읍내 건물, 성벽, 나무 ---------- */
const cents = [], pines = new T.Group();
{
  const m = new Mass();
  for (const b of G.b) {
    const r = ccw(pairs(b.slice(2))), z = Math.min(...r.map(p => H(p[0], p[1]))), cx = r.reduce((s, p) => s + p[0], 0) / r.length, cy = r.reduce((s, p) => s + p[1], 0) / r.length; cents.push([cx, cy, Math.sqrt(Math.abs(area(r)))]);
    if (b[1]) { m.prism(r, z - 1, z + 3.2, '#b0714a'); const o = grow(r, 1.1), q = grow(r, -Math.min(2.6, Math.sqrt(Math.abs(area(r))) * .22)); m.loft(o, z + 3.1, q, z + 6, '#50555c'); m.flat(q, z + 6, '#454a51'); m.flat(o, z + 3.08, '#6b3b2a'); }
    else m.prism(r, z - 1, z + b[0], b[0] > 12 ? '#f1ece4' : '#e8dfd2', ['#cdbfae', '#b9c0c4', '#c9a08c', '#d6cdbf'][(Math.abs(cx * 7 + cy) | 0) % 4]);
  }
  near.add(m.mesh());
  const w = new Mass(); // 성벽
  wall.forEach((a, i) => { const b = wall[(i + 1) % wall.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(L / 9)); for (let s = 0; s < k; s++) { const p = [a[0] + (b[0] - a[0]) * s / k, a[1] + (b[1] - a[1]) * s / k], q = [a[0] + (b[0] - a[0]) * (s + 1) / k, a[1] + (b[1] - a[1]) * (s + 1) / k], l = L / k, z = Math.min(H(...p), H(...q)); w.box(l + 1.6, 6 + Math.abs(H(...p) - H(...q)), 3.4, '#a79c8b', (p[0] + q[0]) / 2, z - 1.5, (p[1] + q[1]) / 2, Math.atan2(q[1] - p[1], q[0] - p[0]), '#cbbfa9'); } });
  const gx = -111, gy = -144, gz = H(gx, gy), ga = Math.atan2(13.1, 19.5); w.box(13, 5, 7, '#968b7b', gx, gz - 1, gy, ga); w.box(11, 3, 5, '#a43a2f', gx, gz + 4, gy, ga);
  const c = Math.cos(ga), s = Math.sin(ga), rr = (a, b) => [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => [gx + u * c - v * s, gy + u * s + v * c]); w.loft(rr(8.6, 5.4), gz + 7, rr(5.4, .5), gz + 11, '#474c53'); w.flat(rr(8.6, 5.4), gz + 6.98, '#7c2f26');
  near.add(w.mesh());
  // 나무: 성 안 숲과 길가 소나무
  const put = [], street = [[-15.5, 24], [-15.6, 12.5], [-10, -24.6], [6, -24.6], [22, -28], [38, -32], [54, -34], [-30, 14], [-30, 32], [-30, 48], [-44, -14], [-62, -10], [-82, -8], [-100, -2], [60, 50], [30, 58], [8, 64]];
  let t = 0; while (put.length < 620 && t++ < 9000) { const x = -360 + rnd() * 560, y = -680 + rnd() * 560; if (inside(x, y, wall) && !cents.some(q => Math.hypot(q[0] - x, q[1] - y) < q[2] * .7 + 5) && Math.hypot(x - gx, y - gy) > 34) put.push([x, y, 3.4 + rnd() * 2.6, 0]); }
  t = 0; while (put.length < 1050 && t++ < 9000) { const x = -900 + rnd() * 1800, y = -900 + rnd() * 1800; if (rawN(x, y) - base > 20 && !inside(x, y, wall)) put.push([x, y, 4 + rnd() * 3.4, 0]); }
  const leaf = n => new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshLambertMaterial({ color: '#ffffff', flatShading: true }), n); let crown = leaf(put.length); const wood = crown, pine = leaf(street.length * 3), trunk = new T.InstancedMesh(new T.CylinderGeometry(.16, .26, 1, 6), new T.MeshLambertMaterial({ color: '#6d4a35' }), street.length);
  const M = new T.Matrix4(), Q = new T.Quaternion(), C = new T.Color(); let k = 0; const set = (x, z, y, a, b, col) => { M.compose(new T.Vector3(x, z, -y), Q, new T.Vector3(a, b, a)); crown.setMatrixAt(k, M); crown.setColorAt(k++, C.set(col)); };
  for (const [x, y, r] of put) set(x, H(x, y) + r * .9, y, r, r * 1.15, ['#56794a', '#64874f', '#4a6c45', '#739058'][rnd() * 4 | 0]);
  crown = pine; k = 0;
  street.forEach(([x, y], i) => { const z = H(x, y); set(x + .3, z + 6.6, y, 2.1, .8, '#3f6d4b'); set(x - 1.1, z + 5.6, y + .7, 1.6, .6, '#4a7a52'); set(x + 1.3, z + 5.2, y - .6, 1.5, .55, '#4a7a52'); M.compose(new T.Vector3(x, z + 3.1, -y), Q, new T.Vector3(1, 6.4, 1)); trunk.setMatrixAt(i, M); });
  wood.castShadow = pine.castShadow = trunk.castShadow = true; near.add(wood); pines.add(pine, trunk); near.add(pines);
  // 주차된 차
  const car = new Mass(), cc = ['#f4f4f2', '#2c3036', '#8d9398', '#f4f4f2', '#44607c', '#b33a32']; const lot = pairs(G.park.reduce((a, b) => Math.abs(area(pairs(b))) > Math.abs(area(pairs(a))) ? b : a));
  for (const y of [22.2, 14.8, 12.8, 5.2, 2.2, -5.2, -8.2, -15.7]) for (let x = 28.3; x < 80; x += 2.6) if (rnd() < .56 && inside(x, y, lot)) { const q = cc[rnd() * 6 | 0]; car.box(1.8, .75, 4.3, q, x, .35, y); car.box(1.6, .6, 2.2, '#39424b', x, 1.1, y, 0, q); }
  near.add(car.mesh());
}

/* ---------- 매장 ---------- */
const S = [[-8, 14.3], [-8, -15.5], [19.8, -15.5], [19.8, -3], [8, -3], [8, 14.3]], store = new T.Group(), roof = new T.Group(), shell = new T.Group(), now = new T.Group(), plan = new T.Group(), nowOut = new T.Group(), planOut = new T.Group(); near.add(store); store.add(roof, shell, now, plan, nowOut, planOut);
const FL = .42;
const FONT = '"Do Hyeon","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
const redraw = [];
const board = (w, h, draw, x, z, y, face, par) => { const t = canvasTex(Math.round(w * 90), Math.round(h * 90), draw); redraw.push(t); const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map: t })); m.position.set(x, z, -y); m.rotation.y = face; par.add(m); return m; };
const WEST = -Math.PI / 2, SOUTH = 0, EAST = Math.PI / 2;
const word = (txt, bg, fg, k = .62) => (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; let s = h * k; c.font = `${s}px ${FONT}`; while (c.measureText(txt).width > w * .92 && s > 8) { s *= .94; c.font = `${s}px ${FONT}`; } c.fillText(txt, w / 2, h * .53); };
{
  const f = new Mass(); f.prism(grow(S, .35), 0, FL - .03, '#a49a8e', '#c9c1b4'); for (let i = 0; i < 3; i++) f.box(1.7 - i * .5, .14, 6.4, '#b7b0a5', -8.35 - (1.7 - i * .5) / 2, i * .14, 4.2); f.box(1.2, .2, 3.4, '#b7b0a5', -5.2, 0, -16.2); store.add(f.mesh());
  // 외벽과 창
  const w = new Mass(), r = ccw(S), hh = 3.5; r.forEach((a, i) => { const b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); w.box(L + .24, hh, .24, '#efe9dd', (a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, Math.atan2(b[1] - a[1], b[0] - a[0]), '#d8cfbf'); });
  w.box(.3, hh, 6.2, '#857a72', -8, 0, 11.2); // 북쪽 벽돌
  const gl = '#2f4a4d', fr = '#22282b', win = (x, y, len, dir, z0, h, n) => { const X = dir ? .34 : len, Y = dir ? len : .34; w.box(X, h, Y, gl, x, z0, y); for (let i = 0; i <= n; i++) { const o = -len / 2 + len * i / n; w.box(dir ? .42 : .1, h, dir ? .1 : .42, fr, x + (dir ? 0 : o), z0, y + (dir ? o : 0)); } w.box(dir ? .42 : len, .1, dir ? len : .42, fr, x, z0 + h, y); };
  win(-8, 4.2, 4.8, 1, FL, 2.6, 5); win(-8, -10, 9.6, 1, FL, 2.7, 8); win(-5.2, -15.5, 2.8, 0, FL, 2.5, 3); win(8, 5, 2.6, 1, FL, 2.4, 2); win(14, -3, 9.4, 0, FL + .7, 2, 7); for (const x of [2, 7, 12, 17]) win(x, -15.5, 2.8, 0, 2.5, .6, 2);
  shell.add(w.mesh());
  // 지붕: 붉은 처마, 기와, 윗벽, 붉은 테
  const o = new Mass(), e = grow(S, 1.35), k = grow(S, -.9); o.prism(e, 3.45, 3.95, '#8f2f2c', '#8f2f2c'); o.flat(grow(S, 1.3), 3.44, '#7a2826'); o.loft(e, 3.95, k, 5.15, '#4b4f55'); o.prism(k, 4.9, 5.9, '#e6dfd1'); o.prism(grow(S, -.45), 5.9, 6.15, '#8f2f2c', '#a39a90');
  for (let y = -15; y < 14.6; y += .75) o.box(.9, .16, .2, '#6e2422', -8.85, 3.3, y); for (let x = -7.6; x < 19.6; x += .75) o.box(.2, .16, .9, '#6e2422', x, 3.3, -16.35);
  roof.add(o.mesh());
  board(10.4, 1.35, (c, W, Hh) => { c.fillStyle = '#26211f'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#322b28'; for (let y = 0; y < Hh; y += 16) c.fillRect(0, y, W, 2); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = `${Hh * .62}px ${FONT}`; c.fillText('고창 파머스 마켓', W * .07, Hh * .53); c.font = `${Hh * .27}px ${FONT}`; c.fillText('고창군 농특산품 전시판매장', W * .64, Hh * .53); }, -8.98, 4.72, 1.4, WEST, roof);
  // 매장 앞 알림판
  board(1.5, 1.9, word('땅콩새싹 막걸리', '#e8ecf4', '#2b3f8c', .2), -8.2, 1.85, .4, WEST, shell); board(1.5, 1.9, word('고창 땅콩', '#f3c34a', '#6a3a1c', .24), -8.2, 1.85, -1.5, WEST, shell); board(1.5, 1.9, word('땅콩빵', '#f7f1e4', '#5a3218', .3), -8.2, 1.85, -3.4, WEST, shell);
}
// 바닥 무늬: 지금과 제안
const floor = par => zones => { const r = ccw(grow(S, -.1)), v = r.map(p => new T.Vector2(p[0], p[1])), g = new T.ShapeGeometry(new T.Shape(v)); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 8) / 28, (p.getY(i) + 15.6) / 30); g.rotateX(-Math.PI / 2);
  const m = new T.Mesh(g, new T.MeshLambertMaterial({ map: canvasTex(1120, 1200, (c, W, Hh) => { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#c9cccf'; c.fillRect(0, 0, W, Hh); c.setTransform(40, 0, 0, -40, 320, Hh - 624); for (const [col, pts] of zones) { ringPath(c, pts); c.closePath(); c.fillStyle = col; c.fill(); } c.strokeStyle = '#a5a9ad'; c.lineWidth = .035; c.beginPath(); for (let i = -8; i < 21; i += 1.2) { c.moveTo(i, -16); c.lineTo(i, 15); } for (let i = -16; i < 15; i += 1.2) { c.moveTo(-8, i); c.lineTo(20, i); } c.stroke(); }) })); m.position.y = FL; m.receiveShadow = true; par.add(m); };
floor(now)([]); floor(plan)([['#ffe27a', [-7.9, -15.4, 1.6, -15.4, 1.6, -7.6, -7.9, -7.6]], ['#d9b9e2', [1.6, -15.4, 19.7, -15.4, 19.7, -3.1, 7.9, -3.1, 7.9, 6.8, -2.6, 6.8, -2.6, -3.4, 1.6, -7.6]]]);
const goods = { nut: ['#c98f4e', '#b97a3b', '#e0b071', '#8a5a34'], grain: ['#e8dcc0', '#cdb98f', '#5d4a57', '#d9c9a0'], berry: ['#5b2a72', '#7a2f63', '#3f1d57', '#a34a86'], leaf: ['#7f8f52', '#a59a63', '#6b7a48', '#8d7b4f'], gift: ['#f1e3cf', '#e98b3a', '#5a2f1d', '#d94f3f'], salt: ['#f4f4f0', '#dcdfe2', '#b9c3c9', '#f4f4f0'], ice: ['#dbe9f1', '#b9d3e2', '#7a2f63', '#f3f6f8'] };
const pile = (m, w, d, z, x, y, set) => { const nx = Math.max(1, Math.round(w / .42)), ny = Math.max(1, Math.round(d / .42)); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) if (rnd() > .08) m.box(w / nx * .82, .12 + rnd() * .2, d / ny * .82, set[rnd() * set.length | 0], x - w / 2 + (i + .5) * w / nx, z, y - d / 2 + (j + .5) * d / ny); };
const island = (m, x, y, w, d, set) => { m.box(w, .82, d, '#26282b', x, FL, y, 0, '#d7a869'); pile(m, w * .92, d * .9, FL + .82, x, y, set); };
const shelf = (m, x, y, w, d, set, col = '#8d8f94') => { const long = w > d; m.box(long ? w : .08, 1.9, long ? .08 : d, col, long ? x : x + d * 0 + w / 2, FL, long ? y - d / 2 : y); for (let i = 0; i < 4; i++) { m.box(w, .06, d, '#cfa56b', x, FL + .3 + i * .48, y); pile(m, w * .94, d * .7, FL + .36 + i * .48, x, y, set); } };
const chill = (m, x, y, w) => { m.box(w, 2.05, .85, '#eef1f2', x, FL, y, 0, '#dfe4e6'); m.box(w * .97, 1.6, .06, '#9fc3cf', x, FL + .3, y + .45); for (let i = 0; i < 3; i++) for (let a = -w / 2 + .3; a < w / 2 - .2; a += .34) m.box(.22, .3, .05, [...goods.berry, ...goods.leaf, '#e8f0ee', '#d98f3a'][rnd() * 10 | 0], x + a, FL + .4 + i * .5, y + .5); };
const chest = (m, x, y, w, d) => { m.box(w, .8, d, '#f3f5f6', x, FL, y, 0, '#a9cbdc'); pile(m, w * .8, d * .7, FL + .68, x, y, goods.ice); };
const common = m => { for (const [x, y] of [[8, -9.2], [0, -9.2]]) { m.box(.6, 1.7, .6, '#f0ece4', x, FL, y); m.box(.62, 1, .62, '#d2a268', x, FL + 1.7, y); } m.box(15.6, 1.4, .16, '#ded6c8', 0, FL, 7); m.box(.16, 1.4, 7.1, '#ded6c8', 1.6, FL, 10.6); };
{
  const m = new Mass(); common(m); // 지금 배치: 사진 다섯 장으로 추정
  chill(m, 10.5, -14.9, 14); shelf(m, 19.2, -9.4, .8, 10, goods.gift); island(m, 14.6, -9.6, 3.4, 1.5, goods.nut); island(m, 14.6, -6.6, 3.4, 1.5, goods.grain); island(m, 10.8, -11.6, 3, 1.4, goods.salt); shelf(m, 10.8, -8.6, 2.6, .8, goods.berry, '#f2f2ef');
  island(m, 3.6, -11.8, 1.2, 5, goods.berry); island(m, 1.2, -6.2, 3, 1.3, goods.nut); shelf(m, -2.6, -12.6, 1, 4, goods.gift, '#b98a55'); m.box(.8, .85, 5.4, '#6d7d8c', -7.1, FL, -11, 0, '#8d99a4'); pile(m, .7, 5.2, FL + .85, -7.1, -11, goods.leaf);
  chest(m, 7.2, -5.6, 1, 2.6); chest(m, 5.8, -5.6, 1, 2.6); m.box(4.2, 1, .8, '#dcd7ce', 3.2, FL, -2.6, 0, '#4a4d52'); m.box(.4, .35, .3, '#1f2326', 2.4, FL + 1, -2.6); m.box(.4, .35, .3, '#1f2326', 4, FL + 1, -2.6);
  m.box(6, 1.05, .9, '#c4894a', 3.6, FL, 2.2, 0, '#e8d4b2'); m.box(1.4, .4, .7, '#8d9296', 2.2, FL + 1.05, 2.2); m.box(1.4, .4, .7, '#8d9296', 4.6, FL + 1.05, 2.2); pile(m, 1, .6, FL + 1.05, 6, 2.2, goods.nut); island(m, 15.6, -4, 4, .9, ['#d9a441', '#8b3f4a', '#c97b4a', '#6d5a8c']);
  now.add(m.mesh()); board(5.6, .8, word('고창명물 땅콩빵', '#f3ead9', '#4a2b18', .6), 3.6, FL + 2.1, 3, SOUTH, now); const t = new Mass(); // 바깥 천막
  for (const [x, y] of [[-12.6, -4.6], [-9.2, -4.6], [-12.6, -13.4], [-9.2, -13.4]]) t.box(.09, 2.4, .09, '#dfe3e6', x, .06, y); t.loft([[-12.8, -13.6], [-9, -13.6], [-9, -4.4], [-12.8, -4.4]], 2.4, [[-10.95, -13], [-10.85, -13], [-10.85, -5], [-10.95, -5]], 3.1, '#f7f7f4'); t.box(1.1, .72, 2, '#7b5c46', -10.9, .06, -7.2); t.box(1.1, .72, 2, '#7b5c46', -10.9, .06, -10.8); nowOut.add(t.mesh());
}
{
  const m = new Mass(); common(m); // 제안 배치
  m.box(.9, 1.05, 4.6, '#ffd400', -7.2, FL, -10.6, 0, '#fff3bf'); m.box(.7, .42, 1.3, '#8d9296', -7.2, FL + 1.05, -9.6); m.box(.7, .42, 1.3, '#8d9296', -7.2, FL + 1.05, -11.4); pile(m, .6, .8, FL + 1.05, -7.2, -12.6, goods.nut);
  chill(m, -1, -14.9, 3.6); m.box(1.2, .95, 1.2, '#ffd400', -4.2, FL, -11.4, 0, '#fff3bf'); pile(m, 1, 1, FL + .95, -4.2, -11.4, goods.nut); // 음료, 맛보기
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { m.box(.86, .56, .5, '#d2a268', -1.6 + i * .9, FL + .1 + j * .6, -8.5, 0, '#e8c896'); if (rnd() < .7) m.box(.5, .4, .1, '#7a5230', -1.6 + i * .9, FL + .16 + j * .6, -8.8); } // 맡김 선반
  const ring = (r, k = 20) => Array.from({ length: k }, (_, i) => [5 + r * Math.cos(i / k * 6.2832), -9.6 + r * Math.sin(i / k * 6.2832)]); m.prism(ring(1.9), FL, FL + .7, '#4b1d57', '#d7a869'); m.prism(ring(1), FL + .7, FL + 1.25, '#4b1d57', '#d7a869'); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.2832, r = i % 2 ? 1.6 : .7; m.box(.3, .28, .3, [...goods.nut, ...goods.berry, '#9dbb5a'][i % 9], 5 + r * Math.cos(a), FL + (i % 2 ? .7 : 1.25), -9.6 + r * Math.sin(a), a); }
  chill(m, 11.6, -14.9, 13); shelf(m, 19.2, -8.8, .8, 9, goods.nut, '#4b1d57'); island(m, 13.2, -10.8, 4.4, 1.4, goods.grain); island(m, 13.2, -7.2, 4.4, 1.4, goods.nut); shelf(m, 14, -3.7, 6, .7, goods.berry, '#f2f2ef');
  for (const [x, y, h] of [[6.9, .4, 3], [6.9, 1.7, 2], [5.6, 1.7, 3], [5.6, .4, 2]]) for (let i = 0; i < h; i++) m.box(1.05, .42, 1.05, ['#c79a62', '#b98a55', '#4b1d57'][i], x, FL + i * .43, y); chest(m, 1.4, 4.6, 2.6, 1); m.box(5, 1, .85, '#4b1d57', 1, FL, -1.8, 0, '#efe6f1'); m.box(.4, .35, .3, '#1f2326', 0, FL + 1, -1.8); m.box(.7, .5, .5, '#c79a62', 2.6, FL + 1, -1.8);
  plan.add(m.mesh());
  board(9, 1.5, (c, W, Hh) => { c.fillStyle = '#4b1d57'; c.fillRect(0, 0, W, Hh); const n = 31, s = W / (n + 1); for (let i = 0; i < 62; i++) { const x = s * (i % n + 1), y = Hh * (i < n ? .3 : .72); c.fillStyle = ['#ffd400', '#f3e6cf', '#e9b98a'][i % 3]; c.beginPath(); c.arc(x, y - 6, 8, 0, 7); c.fill(); c.beginPath(); c.arc(x, y + 16, 11, Math.PI, 0); c.fill(); } }, 19.62, FL + 2.9, -8.8, WEST, plan);
  const t = new Mass(); t.quad([-8.2, 2.7, 13.4], [-11.4, 2.15, 13.4], [-11.4, 2.15, 7.4], [-8.2, 2.7, 7.4], '#ffd400'); t.quad([-8.2, 2.68, 7.4], [-11.4, 2.13, 7.4], [-11.4, 2.13, 13.4], [-8.2, 2.68, 13.4], '#d9b400'); t.box(.6, .1, 4.4, '#8a5a34', -8.6, 1.35, -10.6); for (const y of [-7.6, -13.2]) t.box(.08, 2.1, .08, '#4b1d57', -11.3, .06, y); for (const y of [-2.4, -4.8]) t.box(.6, .45, 1.8, '#8a5a34', -10.6, .06, y); planOut.add(t.mesh());
  board(5.6, .62, word('한 바퀴 돌고 찾는 땅콩빵', '#4b1d57', '#ffd400', .66), -11.44, 2.52, -10.4, WEST, planOut); board(6.4, .9, word('고창읍성 가는 길 270미터', '#ffd400', '#4b1d57', .56), 2.4, 2.45, -15.8, SOUTH, planOut);
}

/* ---------- 걷는 길 ---------- */
const spot = (() => { const m = new Mass(); m.flat(grow(S, 6), .5, '#ffd400'); const o = m.mesh(false); o.material = new T.MeshBasicMaterial({ color: '#ffd400', transparent: true, opacity: .55 }); near.add(o); return o; })();
const go = [[44, 9], [23, 9], [21.6, -1], [20.6, -25], [4, -22.6], [-2, -21.6], ...pairs(G.walk)];
const track = pts => { const d = [0]; for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const L = d[d.length - 1]; return { L, at(s) { s = ((s % L) + L) % L; let i = 1; while (d[i] < s) i++; const k = (s - d[i - 1]) / (d[i] - d[i - 1] || 1), a = pts[i - 1], b = pts[i], l = d[i] - d[i - 1] || 1; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, (b[1] - a[1]) / l, -(b[0] - a[0]) / l]; } }; };
const ribbon = (pts, w, off, col, z, flat) => { const t = track(pts), m = new Mass(), st = flat ? .4 : 3, n = Math.ceil(t.L / st); let p = null; for (let i = 0; i <= n; i++) { const [x, y, nx, ny] = t.at(Math.min(i * st, t.L - .001)), q = [x + nx * off, y + ny * off], e = k => { const a = q[0] + nx * k, b = q[1] + ny * k; return [a, flat ? z : H(a, b) + z, -b]; }, a = e(-w / 2), b = e(w / 2); if (p) m.quad(p[1], b, a, p[0], col); p = [a, b]; } const o = m.mesh(false); o.material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }); return o; };
const lineNear = new T.Group(), linePlan = new T.Group(); near.add(lineNear, linePlan);
lineNear.add(ribbon(go, 2.6, 1.8, '#ffd400', .7), ribbon(go, 2.6, -1.8, '#6a2a7b', .7));
const inGo = [[14, -18.2], [2, -18], [-4.6, -17.6], [-4.8, -13.4], [-3, -12.2], [-2.8, -10], [-5.2, -9.6], [-5.8, -13.4], [-5.8, -17.6], [-10, -18.6], [-13, -21]], inBack = [[-13, -19.4], [-6.6, -18.4], [-5.3, -14], [-3.6, -9.9], [1.4, -10.2], [4, -12.4], [8.6, -12.6], [17.4, -12.6], [17.4, -5.4], [10, -5.4], [4.8, -5], [3.6, -3.2], [4.2, 3], [7.6, 5], [12, 5], [22, 8]];
linePlan.add(ribbon(inGo, .32, 0, '#e0a800', FL + .05, true), ribbon(inBack, .32, 0, '#6a2a7b', FL + .06, true));
const crowd = (n, col) => { const b = new T.InstancedMesh(new T.CylinderGeometry(.2, .3, 1.15, 8), new T.MeshLambertMaterial({ color: col }), n), h = new T.InstancedMesh(new T.SphereGeometry(.2, 10, 8), new T.MeshLambertMaterial({ color: '#f1c9a5' }), n); b.castShadow = true; b.frustumCulled = h.frustumCulled = false; near.add(b, h); return { b, h, n }; };
const cy = crowd(16, '#f2b600'), cp = crowd(16, '#6a2a7b'), tGo = track(go), tBack = track(go.slice().reverse()), tIn = track(inGo), tOut = track(inBack), MM = new T.Matrix4(), QQ = new T.Quaternion();
const walkers = (c, tr, time, speed, size, off, flat, count) => { for (let i = 0; i < c.n; i++) { const on = i < count, [x, y, nx, ny] = tr.at(time * speed + (count ? i * tr.L / count : 0)), a = x + nx * off, b = y + ny * off, z = flat ? (inside(a, b, S) ? FL : .1) : H(a, b), s = on ? size : .0001; MM.compose(new T.Vector3(a, z + .6 * s, -b), QQ, new T.Vector3(s, s, s)); c.b.setMatrixAt(i, MM); MM.compose(new T.Vector3(a, z + 1.38 * s, -b), QQ, new T.Vector3(s, s, s)); c.h.setMatrixAt(i, MM); } c.b.instanceMatrix.needsUpdate = c.h.instanceMatrix.needsUpdate = true; };

/* ---------- 고창군 전체 ---------- */
const U = 1 / 20, rawW = field(G.wide, 1), WH = (x, y) => rawW(x, y) * U * 3.2;
{
  const n = 160, h = G.wide.h, g = new T.PlaneGeometry(2 * h * U, 2 * h * U, n, n); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, WH(p.getX(i) / U, -p.getZ(i) / U)); g.computeVertexNormals();
  const tex = canvasTex(2048, 2048, (c, W) => { const q = document.createElement('canvas'), k = 256, d = q.getContext('2d'); q.width = q.height = k; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const z = rawW(-h + (i + .5) * 2 * h / k, h - (j + .5) * 2 * h / k); d.fillStyle = z < .7 ? '#7fb6d0' : z < 5 ? '#d3cda0' : z < 45 ? '#d8bf8f' : z < 110 ? '#a9b277' : z < 220 ? '#7f9c5f' : '#648450'; d.fillRect(i, j, 1, 1); } c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(q, 0, 0, W, W); const s = W / (2 * h); c.setTransform(s, 0, 0, -s, W / 2, W / 2); c.lineJoin = c.lineCap = 'round';
    c.beginPath(); c.rect(-h, -h, 2 * h, 2 * h); const b = G.wide.bd; for (let i = 0; i < b.length; i += 2) c[i ? 'lineTo' : 'moveTo'](b[i], b[i + 1]); c.closePath(); c.fillStyle = 'rgba(196,206,212,.66)'; c.fill('evenodd');
    for (const r of G.wide.road) { ringPath(c, r.slice(1)); c.lineWidth = r[0] ? 190 : 95; c.strokeStyle = r[0] ? '#8f2f2c' : '#fbf6ea'; c.stroke(); } ringPath(c, b); c.closePath(); c.lineWidth = 130; c.strokeStyle = '#4b1d57'; c.stroke(); });
  const m = new T.Mesh(g, new T.MeshLambertMaterial({ map: tex })); m.receiveShadow = true; wide.add(m);
  const pin = (x, y, r, hh, col) => { const z = WH(x, y), a = new T.Mesh(new T.CylinderGeometry(r * .16, r * .16, hh, 8), new T.MeshLambertMaterial({ color: '#4b1d57' })), b = new T.Mesh(new T.SphereGeometry(r, 20, 14), new T.MeshLambertMaterial({ color: col })); a.position.set(x * U, z + hh / 2, -y * U); b.position.set(x * U, z + hh, -y * U); a.castShadow = b.castShadow = true; wide.add(a, b); return z + hh; };
  const [mx, my] = G.wide.me, top = pin(mx, my, 24, 100, '#ffd400'); wide.userData.top = top;
  G.wide.pts = G.wide.pts.filter(q => q[0] !== '고인돌휴게소');
  for (const q of G.wide.pts) { q.z = pin(q[1], q[2], 13, 46, '#ffffff'); const a = new T.Vector3(q[1] * U, q.z, -q[2] * U), b = new T.Vector3(mx * U, top, -my * U), c = a.clone().add(b).multiplyScalar(.5); c.y += 40 + a.distanceTo(b) * .22; wide.add(new T.Mesh(new T.TubeGeometry(new T.QuadraticBezierCurve3(a, c, b), 40, 2.6, 6), new T.MeshLambertMaterial({ color: q[0].startsWith('학원') ? '#ffd400' : '#4b1d57' }))); }
}

/* ---------- 이름표 ---------- */
const L = []; const tag = (views, txt, x, y, z, pr = 1, cls = '', mode) => { const e = document.createElement('div'); e.className = 'tag ' + cls; const [a, b] = txt.split('|'); e.textContent = a; if (b) { const s = document.createElement('small'); s.textContent = b; e.append(s); } lay.append(e); L.push({ e, views, p: new T.Vector3(x, z, -y), pr, mode }); };
{
  const [mx, my] = G.wide.me; L.length = 0; const w = (n, x, y, z, pr, c) => tag(['county'], n, x * U, y * U, z + 30, pr, c); w('고창이엠푸드 로컬판매장', mx, my, wide.userData.top + 8, 9, 'me');
  for (const q of G.wide.pts) w(`${q[0]}|${q[3]}킬로미터 · ${q[4]}분`, q[1], q[2], q.z, q[0].startsWith('학원') ? 8 : q[0] === '선운사' ? 7 : q[0] === '고인돌박물관' ? 6 : 5);
  const c = ['castle']; tag(c, '고창이엠푸드 로컬판매장', 2, 0, 15, 9, 'me'); tag(c, '고창읍성 북문', -111, -144, H(-111, -144) + 17, 8); tag(c, '고창읍성|성벽 둘레 약 1,690미터', -60, -330, H(-60, -330) + 22, 6); tag(c, '공영주차장', 58, 12, 8, 7); tag(c, '문화의전당', -62, 45, 20, 5); tag(c, '모양갤러리', -4, -47, 10, 4); tag(c, '한옥마을', 62, -66, 10, 3); tag(c, '판소리박물관', -231, -64, 14, 4); tag(c, '모양성공원', -100, -62, 7, 2); tag(c, '고창천', 60, 78, 6, 2); tag(c, '주차 뒤 성으로', 12, -24, 9, 6, 'go'); tag(c, '성에서 차로', -78, -62, 9, 5, 'back');
  const o = ['outside']; tag(o, '교흥길 쪽 정문', -10.4, 4.2, .2, 8); tag(o, '읍성 쪽 문', -5.2, -15.8, 3, 7); tag(o, '천막 자리', -10.9, -9, 3.5, 6, '', 'now'); tag(o, '성 가는 길 창구', -11.2, -10.6, 3.6, 8, 'go', 'plan'); tag(o, '남쪽 길 안내판', 2.4, -16, 3.4, 6, 'go', 'plan'); tag(o, '공영주차장', 34, 6, 3, 5); tag(o, '모양갤러리', -4, -44, 7, 3);
  const i = ['inside'], n = (t, x, y, p, z = 2.4) => tag(i, t, x, y, FL + z, p, '', 'now'), p = (t, x, y, q, k, z = 2.4) => tag(i, t, x, y, FL + z, q, k, 'plan');
  n('땅콩빵 조리대', 3.6, 2.2, 9, 3); n('계산대', 3.2, -2.6, 8, 1.6); n('냉장 진열장', 11, -14.9, 7); n('복분자 제품', 3.6, -11.8, 7, 1.5); n('쌀·보리·잡곡', 14.6, -6.6, 5, 1.4); n('땅콩 가공품', 14.6, -9.6, 5, 1.4); n('농가 상품 선반', 19.2, -9.4, 6, 2.2); n('선물·기념품', -2.6, -12.6, 5, 2.1); n('말린 나물', -7.1, -10, 6, 1.5); n('천연염색·공예', 15.6, -4, 4, 1.6); n('화장실·창고', 4.6, 10.8, 3, 1.4);
  for (const m of ['now', 'plan']) { tag(i, '읍성 쪽 문', -5.2, -16.4, 1.3, 8, 'door', m); tag(i, '교흥길 쪽 정문', -9, 4.2, 1.3, 8, 'door', m); tag(i, '주차장 쪽 문', 8.6, 5, 1.3, 8, 'door', m); }
  p('성 가는 길 창구', -7.6, -10.6, 9, 'go', 2); p('맡김 선반', -.2, -8.5, 8, 'back', 2.3); p('음료·맛보기', -1.4, -14.6, 7, 'go', 2.4); p('계절 매대', 5, -9.6, 9, 'back', 2); p('값의 까닭 벽', 19.4, -8.8, 8, 'back', 3.2); p('차에 싣는 상품', 6.3, 1.1, 8, 'back', 1.9); p('계산·택배 접수', 1, -1.8, 7, 'back', 1.7); p('쌀·땅콩·잡곡', 13.2, -9, 4, '', 1.5);
}

/* ---------- 시점 ---------- */
const V = {
  county: { t: [170, 0, 40], r: 2120, th: .06, ph: .74, d: 60 }, castle: { t: [-44, 4, 72], r: 430, th: 2.62, ph: .98, d: 330 },
  outside: { t: [-1, 2.2, 3.6], r: 45, th: -1.14, ph: 1.3, d: 48 }, inside: { t: [5.4, 0, 3.6], r: 50, th: -.32, ph: .62, d: 40 }
};
let view = 'castle', mode = 'now', c0 = { t: new T.Vector3(...V.castle.t), r: 900, th: 2.2, ph: .7 }, goal = null, W = 1, Hh = 1, shown = true, dirty = 3, free = false; // free: 손으로 자리를 옮긴 뒤에는 매장 쪽으로 끌어당기지 않음
const wideK = () => Math.max(1, 1.28 / (W / Hh)) ** .85, aim = k => (free = false, { t: new T.Vector3(...V[k].t), r: V[k].r * wideK(), th: c0.th + wrap(V[k].th - c0.th), ph: V[k].ph });
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const apply = () => {
  const co = view === 'county', ins = view === 'inside', p = mode === 'plan'; wide.visible = co; near.visible = !co; roof.visible = !ins; pines.visible = !ins; spot.visible = view === 'castle'; shell.scale.y = ins ? .3 : 1; now.visible = !p; plan.visible = p; nowOut.visible = !p; planOut.visible = p; lineNear.visible = view === 'castle'; linePlan.visible = p && (ins || view === 'outside');
  scene.fog.near = co ? 3200 : 900; scene.fog.far = co ? 7000 : 2600; const d = V[view].d, k = co ? 1200 : d; sun.target.position.set(...V[view].t); sun.position.set(V[view].t[0] - k * 1.1, k * 1.9, V[view].t[2] + k * .9); const s = sun.shadow.camera; s.left = s.bottom = -k; s.right = s.top = k; s.near = 1; s.far = k * 6; s.updateProjectionMatrix(); sun.shadow.normalBias = co ? 6 : view === 'castle' ? 1.2 : .05; dirty = 3;
};
const show = (k, jump) => { const swap = (k === 'county') !== (view === 'county'); view = k; apply(); const g = aim(k); if (jump || calm || swap) { c0 = jump || calm ? g : { ...g, r: g.r * (k === 'county' ? .7 : 1.6), ph: g.ph * .8 }; } goal = g; dirty = 3; };
const fit = () => { const b = stage.getBoundingClientRect(); W = Math.max(1, b.width); Hh = Math.max(1, b.height); R.setSize(W, Hh, false); cam.aspect = W / Hh; cam.updateProjectionMatrix(); dirty = 3; };
const stageSize = new ResizeObserver(() => { fit(); goal = aim(view); }); stageSize.observe(stage);
const stageSeen = new IntersectionObserver(e => { shown = e[0].isIntersecting; }); stageSeen.observe(stage);

/* ---------- 손가락과 마우스 ---------- */
const lim = () => { c0.ph = Math.max(.12, Math.min(1.45, c0.ph)); const b = V[view].r * wideK(); c0.r = Math.max(b * (view === 'outside' ? .36 : .25), Math.min(b * 1.8, c0.r)); dirty = 3; };
// 가까이 갈 때 다가갈 자리. 매장 바깥에서는 보고 있는 쪽 벽 앞
const NEAR = { castle: () => [0, 4, 0], county: () => [G.wide.me[0] * U, 0, -G.wide.me[1] * U], outside: th => { const s = Math.sin(th), c = Math.cos(th), q = ((s / 13.9) ** 4 + (c / 14.9) ** 4) ** -.25; return [5.9 + s * q, 2.6, .6 + c * q]; }, inside: () => V.inside.t };
const lean = () => { let k = Math.max(0, Math.min(1, (.75 - c0.r / (V[view].r * wideK())) / .45)); k = k * k * (3 - 2 * k); const n = NEAR[view](c0.th), t = V[view].t; return new T.Vector3((n[0] - t[0]) * k, (n[1] - t[1]) * k, (n[2] - t[2]) * k); };
// 옮길 수 있는 범위를 지키고, 카메라가 매장이나 언덕 속에 들지 않게 함
const FAR = { county: 1000, castle: 330, outside: 34, inside: 20 }, skin = grow(S, 2.5);
const eye = () => { const s = c0.r * Math.sin(c0.ph); return [c0.t.x + s * Math.sin(c0.th), c0.t.y + c0.r * Math.cos(c0.ph), c0.t.z + s * Math.cos(c0.th)]; };
const keep = () => {
  const t = V[view].t, x = c0.t.x - t[0], z = c0.t.z - t[2], d = Math.hypot(x, z), m = FAR[view]; if (d > m) { c0.t.x = t[0] + x / d * m; c0.t.z = t[2] + z / d * m; }
  if (view === 'outside') for (let i = 0; i < 60; i++) { const e = eye(); if (e[1] > 8 || !inside(e[0], -e[2], skin)) break; c0.r *= 1.04; }
  if (view === 'castle') for (let i = 0; i < 60 && c0.ph > .2; i++) { const e = eye(); if (e[1] > H(e[0], -e[2]) + 12) break; c0.ph -= .02; }
};
const move = f => { const a = lean(); f(); lim(); if (!free) c0.t.add(lean()).sub(a); keep(); };
const slide = (dx, dy) => { const k = 2 * c0.r * Math.tan(cam.fov * Math.PI / 360) / Hh, v = k / Math.max(.4, Math.cos(c0.ph)), C = Math.cos(c0.th), S2 = Math.sin(c0.th), high = () => view === 'castle' ? H(c0.t.x, -c0.t.z) : 0, h = high(); c0.t.x -= dx * k * C + dy * v * S2; c0.t.z += dx * k * S2 - dy * v * C; keep(); c0.t.y += high() - h; dirty = 3; };
const pts = new Map(); let gap = 0, grip = 0, mid = [0, 0], from = [0, 0]; // grip: 두 손가락이 닿은 순간의 거리와 간격
const two = () => { const [a, b] = [...pts.values()]; return [Math.max(8, Math.hypot(a[0] - b[0], a[1] - b[1])), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]]; };
stage.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; pts.set(e.pointerId, [e.clientX, e.clientY]); try { stage.setPointerCapture(e.pointerId); } catch (_) { } goal = null; gap = 0; if (pts.size > 1) { [gap, mid] = two(); from = mid; grip = c0.r * gap; } });
stage.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); 
  if (pts.size > 1) { // 두 손가락: 벌리면 가까이, 함께 밀면 자리 옮기기
    const [d, m] = two();
    if (gap) { if (Math.hypot(m[0] - from[0], m[1] - from[1]) > 48) free = true; move(() => { c0.r = grip / d; }); slide(m[0] - mid[0], m[1] - mid[1]); } else { from = m; grip = c0.r * d; }
    gap = d; mid = m;
  } else if (e.shiftKey || e.buttons === 2) { free = true; slide(dx, dy); } else move(() => { c0.th -= dx * .006; c0.ph -= dy * .005; });
});
stage.addEventListener('touchmove', e => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false }); // 두 손가락일 때는 쪽이 넘어가지 않게
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(t, e => { pts.delete(e.pointerId); gap = 0; });
stage.addEventListener('contextmenu', e => e.preventDefault());
stage.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); goal = null; move(() => { c0.r *= Math.max(.5, 1 + e.deltaY * .004); }); }, { passive: false });
const act = { left: () => c0.th -= .35, right: () => c0.th += .35, up: () => c0.ph -= .14, down: () => c0.ph += .14, in: () => c0.r *= .8, out: () => c0.r *= 1.25 };
const nudge = k => { if (k === 'home') { goal = aim(view); return; } const s = { ...c0, t: c0.t.clone() }; if (goal) c0 = { ...goal, t: goal.t.clone() }; /* 앞서 누른 만큼에서 이어 셈 */ move(act[k]); goal = c0; c0 = calm ? goal : s; };
document.getElementById('pad').addEventListener('click', e => { const b = e.target.closest('button'); if (b) nudge(b.dataset.k); });
stage.addEventListener('keydown', e => { const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', '+': 'in', '=': 'in', '-': 'out', Home: 'home' }[e.key]; if (k && e.target === stage) { e.preventDefault(); nudge(k); } });

/* ---------- 그리기 ---------- */
const v3 = new T.Vector3(), order = L.slice().sort((a, b) => b.pr - a.pr);
// 매장 건물에 가려진 자리인지: 카메라와 이름표 자리를 잇는 선이 벽이나 지붕 윗단을 지나는지 살핌
const body = grow(S, -.1), crown = grow(S, -.45), eyeAt = new T.Vector3();
const behind = p => { eyeAt.copy(cam.position); const n = 160, L0 = eyeAt.distanceTo(p), m = Math.min(1, 60 / L0); for (let i = 1; i < n; i++) { const k = m * i / n, x = p.x + (eyeAt.x - p.x) * k, z = p.y + (eyeAt.y - p.y) * k, y = -(p.z + (eyeAt.z - p.z) * k); if (z > 6.15) return false; if (inside(x, y, body) && z < 4.5 || inside(x, y, crown)) return true; } return false; };
const names = () => { const used = []; for (const l of order) { const on = l.views.includes(view) && (!l.mode || l.mode === mode); if (!on) { if (l.on !== 0) { l.e.style.visibility = 'hidden'; l.on = 0; } continue; } v3.copy(l.p).project(cam); let x = (v3.x + 1) / 2 * W; const y = (1 - v3.y) / 2 * Hh; if (!l.w || l.v !== W) { l.w = l.e.offsetWidth; l.h = l.e.offsetHeight; l.v = W; } if (l.pr === 9 && x > 0 && x < W) x = Math.max(l.w / 2 + 6, Math.min(W - l.w / 2 - 6, x)); const a = [x - l.w / 2 - 3, y - l.h - 9, x + l.w / 2 + 3, y + 3], ok = v3.z < 1 && !(view === 'outside' && behind(l.p)) && a[0] > 2 && a[2] < W - 2 && a[1] > 4 && a[3] < Hh - 4 && !used.some(u => a[0] < u[2] && a[2] > u[0] && a[1] < u[3] && a[3] > u[1]); l.e.style.visibility = ok ? 'visible' : 'hidden'; l.on = 1; if (ok) { used.push(a); l.e.style.transform = `translate(${(x - l.w / 2).toFixed(1)}px,${(y - l.h - 7).toFixed(1)}px)`; } } };
let last = 0, time = 0;
const frame = ms => {
  requestAnimationFrame(frame); const dt = Math.min(.05, (ms - last) / 1000); last = ms; if (!shown) return;
  if (goal) { const k = 1 - Math.exp(-dt * 4.2), d = goal.th - c0.th; c0.t.lerp(goal.t, k); c0.r += (goal.r - c0.r) * k; c0.th += d * k; c0.ph += (goal.ph - c0.ph) * k; if (Math.abs(d) + Math.abs(goal.r - c0.r) / goal.r + c0.t.distanceTo(goal.t) / goal.r < .0008) goal = null; dirty = 2; }
  const moving = !calm && view !== 'county' && (view === 'castle' || mode === 'plan'); if (!dirty && !moving) return; if (!calm) time += dt;
  if (view === 'castle') { walkers(cy, tGo, time, 9, 3.4, 1.8, false, 16); walkers(cp, tBack, time, 9, 3.4, 1.8, false, 16); } else { const n = mode === 'plan' && view !== 'county' ? 8 : 0; walkers(cy, tIn, time, 1.1, 1, 0, true, n); walkers(cp, tOut, time, 1.1, 1, 0, true, n ? 10 : 0); }
  const s = Math.sin(c0.ph); cam.near = view === 'county' ? 20 : view === 'castle' ? 4 : 1; cam.far = view === 'county' ? 9000 : 3000; cam.position.set(c0.t.x + c0.r * s * Math.sin(c0.th), c0.t.y + c0.r * Math.cos(c0.ph), c0.t.z + c0.r * s * Math.cos(c0.th)); cam.lookAt(c0.t); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  R.render(scene, cam); names(); if (dirty) dirty--;
};
fit(); apply(); c0 = aim('castle'); c0.r *= calm ? 1 : 1.7; c0.th -= calm ? 0 : .5; goal = aim('castle');
window.STORE = { show, mode: m => { mode = m; apply(); }, get state() { return { view, mode, r: c0.r, calls: R.info.render.calls, tris: R.info.render.triangles }; } };
document.getElementById('wait').hidden = true; requestAnimationFrame(frame);
if (document.fonts) document.fonts.load('40px "Do Hyeon"', '고창파머스마켓').then(() => { redraw.forEach(t => t.redraw()); L.forEach(l => l.w = 0); dirty = 3; }).catch(() => { });
}
