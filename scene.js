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
  g.setIndex([...Array(g.index.count / 3).keys()].flatMap(t => { const v = [0, 1, 2].map(k => g.index.getX(t * 3 + k)); return v.every(i => Math.abs(p.getX(i)) < 61 && Math.abs(p.getZ(i)) < 61) ? [] : v; })); // 매장 둘레는 아래의 자세한 땅이 덮으므로 겹치는 조각을 뺌
  const m = new T.Mesh(g, new T.MeshLambertMaterial({ map: canvasTex(2048, 2048, (c, w) => paint(c, w, HALF, false)) })); m.receiveShadow = true; near.add(m);
  const f = new T.PlaneGeometry(150, 150, 30, 30); f.rotateX(-Math.PI / 2); const n = new T.Mesh(f, new T.MeshLambertMaterial({ map: canvasTex(2048, 2048, (c, w) => paint(c, w, 75, true)) })); n.position.y = .06; n.receiveShadow = true; near.add(n);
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
  const f = new Mass(); f.prism(grow(S, .35), 0, FL - .03, '#a49a8e', '#c9c1b4'); for (let i = 0; i < 3; i++) f.box(1.7 - i * .5, .14, 6.4, '#b7b0a5', -8.35 - (1.7 - i * .5) / 2, i * .14, 4.2); f.box(4.4, .3, 1.7, '#a98a63', 3.6, 0, -16.7); store.add(f.mesh());
  // 외벽과 창
  const w = new Mass(), r = ccw(S), hh = 3.5; r.forEach((a, i) => { const b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); w.box(L + .24, hh, .24, '#efe9dd', (a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, Math.atan2(b[1] - a[1], b[0] - a[0]), '#d8cfbf'); });
  w.box(.3, hh, 6.2, '#857a72', -8, 0, 11.2); // 북쪽 벽돌
  const gl = '#2f4a4d', fr = '#22282b', win = (x, y, len, dir, z0, h, n) => { const X = dir ? .34 : len, Y = dir ? len : .34; w.box(X, h, Y, gl, x, z0, y); for (let i = 0; i <= n; i++) { const o = -len / 2 + len * i / n; w.box(dir ? .42 : .1, h, dir ? .1 : .42, fr, x + (dir ? 0 : o), z0, y + (dir ? o : 0)); } w.box(dir ? .42 : len, .1, dir ? len : .42, fr, x, z0 + h, y); };
  win(-8, 4.2, 4.8, 1, FL, 2.6, 5); win(-8, -10, 9.6, 1, FL, 2.7, 8); win(-3.6, -15.5, 7.4, 0, FL + .5, 2, 6); win(3.6, -15.5, 3.4, 0, FL, 2.5, 4); win(8, 5, 2.6, 1, FL, 2.4, 2); win(14, -3, 9.4, 0, FL + .7, 2, 7); for (const x of [7.4, 12, 16.8]) win(x, -15.5, 1.6, 0, 2.5, .6, 2);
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
  const m = new T.Mesh(g, new T.MeshLambertMaterial({ map: canvasTex(1120, 1200, (c, W, Hh) => { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#c9cccf'; c.fillRect(0, 0, W, Hh); c.setTransform(40, 0, 0, -40, 320, Hh - 624); for (const [col, pts] of zones) { ringPath(c, pts); c.closePath(); c.fillStyle = col; c.fill(); } c.strokeStyle = '#a5a9ad'; c.lineWidth = .035; c.beginPath(); for (let i = -8; i < 21; i += 1.2) { c.moveTo(i, -16); c.lineTo(i, 15); } for (let i = -16; i < 15; i += 1.2) { c.moveTo(-8, i); c.lineTo(20, i); } c.stroke(); c.fillStyle = '#3a3d42'; for (let i = -6.8; i < 20; i += 2.4) for (let j = -14.8; j < 15; j += 2.4) c.fillRect(i - .13, j - .13, .26, .26); }) })); m.position.y = FL; m.receiveShadow = true; par.add(m); };
floor(now)([['#dfe6df', [-7.9, -15.4, 1, -15.4, 1, -5, -7.9, -5]], ['#d9dad6', [-7.9, -5, .5, -5, .5, 7, -7.9, 7]]]); floor(plan)([['#ffe27a', [-7.9, -15.4, 1, -15.4, 1, -5, -7.9, -5]], ['#d9b9e2', [1, -15.4, 19.7, -15.4, 19.7, -3.1, 7.9, -3.1, 7.9, -3.6, 1, -3.6]]]);
const goods = { nut: ['#c98f4e', '#b97a3b', '#e0b071', '#8a5a34'], grain: ['#e8dcc0', '#cdb98f', '#5d4a57', '#d9c9a0'], berry: ['#5b2a72', '#7a2f63', '#3f1d57', '#a34a86'], leaf: ['#7f8f52', '#a59a63', '#6b7a48', '#8d7b4f'], gift: ['#f1e3cf', '#e98b3a', '#5a2f1d', '#d94f3f'], salt: ['#f4f4f0', '#dcdfe2', '#b9c3c9', '#f4f4f0'], ice: ['#dbe9f1', '#b9d3e2', '#7a2f63', '#f3f6f8'] };
const pile = (m, w, d, z, x, y, set) => { const nx = Math.max(1, Math.round(w / .42)), ny = Math.max(1, Math.round(d / .42)); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) if (rnd() > .08) m.box(w / nx * .82, .12 + rnd() * .2, d / ny * .82, set[rnd() * set.length | 0], x - w / 2 + (i + .5) * w / nx, z, y - d / 2 + (j + .5) * d / ny); };
const island = (m, x, y, w, d, set) => { m.box(w, .82, d, '#26282b', x, FL, y, 0, '#d7a869'); pile(m, w * .92, d * .9, FL + .82, x, y, set); };
const shelf = (m, x, y, w, d, set, col = '#8d8f94') => { const long = w > d; m.box(long ? w : .08, 1.9, long ? .08 : d, col, long ? x : x + d * 0 + w / 2, FL, long ? y - d / 2 : y); for (let i = 0; i < 4; i++) { m.box(w, .06, d, '#cfa56b', x, FL + .3 + i * .48, y); pile(m, w * .94, d * .7, FL + .36 + i * .48, x, y, set); } };
const chill = (m, x, y, w) => { m.box(w, 2.05, .85, '#eef1f2', x, FL, y, 0, '#dfe4e6'); m.box(w * .97, 1.6, .06, '#9fc3cf', x, FL + .3, y + .45); for (let i = 0; i < 3; i++) for (let a = -w / 2 + .3; a < w / 2 - .2; a += .34) m.box(.22, .3, .05, [...goods.berry, ...goods.leaf, '#e8f0ee', '#d98f3a'][rnd() * 10 | 0], x + a, FL + .4 + i * .5, y + .5); };
const chest = (m, x, y, w, d) => { m.box(w, .8, d, '#f3f5f6', x, FL, y, 0, '#a9cbdc'); pile(m, w * .8, d * .7, FL + .68, x, y, goods.ice); };
// 매장 안: 2026년 12월에 보내온 실내 동영상 96초에서 촬영 동선과 점 위치를 되살려 건물 외곽에 맞춘 배치
const both = (w, h, draw, x, z, y, face, par) => { const d = .03; board(w, h, draw, x + Math.sin(face) * d, z, y - Math.cos(face) * d, face, par); board(w, h, draw, x - Math.sin(face) * d, z, y + Math.cos(face) * d, face + Math.PI, par); };
const navy = (m, x, y, w, d, set) => { m.box(w, .84, d, '#262c3d', x, FL, y, 0, '#d7a869'); const L = w > d; for (let a = -Math.max(w, d) / 2 + .5; a < Math.max(w, d) / 2 - .2; a += .62) m.box(L ? .05 : w + .03, .05, L ? d + .03 : .05, '#c9ccd0', x + (L ? a : 0), FL + .7, y + (L ? 0 : a)); if (set) pile(m, w * .92, d * .94, FL + .84, x, y, set); };
const bottles = (m, x, y, w, d, z, set) => { const nx = Math.round(w / .24), ny = Math.round(d / .24); for (let j = 0; j < ny; j++) { const c = set[(j / 5 | 0) % set.length]; for (let i = 0; i < nx; i++) if (rnd() > .06) { const X = x - w / 2 + (i + .5) * w / nx, Y = y - d / 2 + (j + .5) * d / ny; m.box(.13, .24, .13, c, X, z, Y); m.box(.05, .09, .05, '#e9e4d8', X, z + .24, Y); } } }; // 병
const leafy = (m, x, y, h) => { m.box(.4, .45, .4, '#f4f4f1', x, FL, y); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .12 + (i % 3) * .12, z = FL + .45 + i * (h - .75) / 9; m.box(.34, .07, .2, ['#4f7d46', '#6b9a57', '#3f6b3f'][i % 3], x + r * Math.cos(a), z + .1, y + r * Math.sin(a), a); m.box(.03, (h - .6) * .8, .03, '#7a5a3a', x + (i % 2) * .06, FL + .45, y); } }; // 화분
const cloth = (m, x, y, w, d, col, set) => { m.box(w, .78, d, col, x, FL, y, 0, col); pile(m, w * .88, d * .92, FL + .78, x, y, set); };
const rack = (m, x, y, w, d, set, h = 2, col = '#23262b', wood = '#9a6238') => { const L = w > d; for (const a of [-1, 0, 1]) for (const b of [-1, 1]) m.box(.06, h, .06, col, x + (L ? a * w / 2 : b * w / 2), FL, y + (L ? b * d / 2 : a * d / 2)); for (let z = .16; z < h - .1; z += .42) { m.box(w, .05, d, wood, x, FL + z, y); pile(m, w * .92, d * .8, FL + z + .05, x, y, set); } }; // 틀만 있는 선반
const gondola = (m, x, y, w, d, sets) => { m.box(.07, 1.75, d, '#f2f2ef', x, FL, y); m.box(w, .16, d, '#e6e6e2', x, FL, y); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const k = w / 2 * (i ? .82 : .96); m.box(k, .04, d, '#f7f7f4', x + s * k / 2, FL + .18 + i * .42, y); pile(m, k * .9, d * .96, FL + .22 + i * .42, x + s * k / 2, y, sets[(i + (s > 0 ? 2 : 0)) % sets.length]); } }; // 흰 양면 선반
const cool = (m, x, y, w, back, col, head) => { const s = back ? 1 : -1; m.box(w, 2.05, .8, col, x, FL, y, 0, head || col); if (head) m.box(w * .98, .28, .04, head, x, FL + 1.74, y + s * .41); m.box(w * .92, 1.42, .04, '#a9cdd6', x, FL + .28, y + s * .41); for (let i = 0; i < 4; i++) for (let a = -w / 2 + .2; a < w / 2 - .12; a += .17) m.box(.1, .22, .04, ['#5b2a72', '#33203f', '#d98f3a', '#c23b32', '#f0f2ee', '#5f9d4a', '#7a2f63'][rnd() * 7 | 0], x + a, FL + .34 + i * .34, y + s * .44); }; // 유리문 냉장고
const chair = (m, x, y, r) => { m.box(.46, .07, .46, '#4a3630', x, FL + .42, y, r); m.box(.46, .4, .07, '#4a3630', x - Math.sin(r) * .22, FL + .46, y + Math.cos(r) * .22, r); m.box(.08, .42, .08, '#2a2c30', x, FL, y); };
const glass = (m, x0, y0, x1, y1, h = 1.5) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(L / 1.25)), r = Math.atan2(y1 - y0, x1 - x0), X = (x0 + x1) / 2, Y = (y0 + y1) / 2; m.box(L, h - .1, .03, '#b8d3d2', X, FL + .05, Y, r); for (const z of [0, h - .06]) m.box(L, .08, .1, '#1f2226', X, FL + z, Y, r); for (let i = 0; i <= n; i++) m.box(.08, h, .1, '#1f2226', x0 + (x1 - x0) * i / n, FL, y0 + (y1 - y0) * i / n, r); }; // 검은 틀 유리벽
const toy = ['#3a6fb0', '#e04f7a', '#f2b632', '#5fae6b', '#f4f1ea'], book = ['#2d5f9e', '#e8e2d4', '#c94f3d', '#e9b13a', '#5a8f6b', '#f4f1ea'], sauce = ['#3a2418', '#c78a2c', '#6a2a7b', '#2f4a8c', '#e9b13a', '#f4f1ea'], tint = ['#d98f8f', '#c9a24a', '#6d7f9f', '#a65a7a', '#e2d3b8'];
const real = (m, par, p) => { // p가 참이면 제안에서 바뀌는 자리를 비움
  // 쉼터: 유리벽 두 면, 책장, 상, 창가 전시 탁자
  glass(m, -7.8, -5, 1, -5); glass(m, 1, -15.3, 1, -7.6); glass(m, 1, -6, 1, -5);
  rack(m, -3.4, -5.45, 5.4, .5, book, 1.9); cloth(m, -3.4, -14.7, 2.6, .8, '#f3f1ec', goods.nut); m.box(1.5, .85, .07, '#16181b', -3.4, FL + 1.25, -15.05); m.box(.9, 2, .05, '#eef3ea', -5.6, FL, -14.8, 0, '#5a9a4e'); m.box(.9, .35, .06, '#5a9a4e', -5.6, FL + 1.55, -14.8);
  for (const [x, y] of [[-4.6, -8.2], [-1.6, -8.4], [-3, -11.6]]) { m.box(1.5, .06, .8, '#b98a5e', x, FL + .7, y); m.box(.08, .7, .5, '#2a2c30', x - .5, FL, y); m.box(.08, .7, .5, '#2a2c30', x + .5, FL, y); chair(m, x - .4, y + .8, 0); chair(m, x + .4, y - .8, Math.PI); }
  for (const [x, y, h] of [[.2, -14.6, 1.7], [-.6, -14.8, 1.3], [.4, -5.6, 1.4]]) leafy(m, x, y, h);
  m.box(.4, 1.1, 1, '#b5763f', .6, FL, -9.6); m.box(.04, 1, .7, '#f4f1ea', .3, FL + .5, -10.6, .1);
  // 읍성 쪽 문 앞: 상자 놓는 철제 선반, 검은 틀 선반
  rack(m, 5, -14.5, .55, 1.7, ['#c79a62', '#b98a55', '#d9b98a'], 2.1, '#aeb4b8', '#c9b28c'); both(.8, 1.05, word('신팔광', '#f7f3e6', '#5b6b2a', .22), 4.68, FL + 1.55, -14.2, WEST, par);
  rack(m, 5.2, -12.4, .8, 2, [...goods.berry, ...goods.gift, '#d9c7a4'], 2);
  if (!p) { for (let y = -12.2; y < -8.6; y += .95) { m.box(.55, .1, .85, '#3b86c4', 1.6, FL + .75, y); m.box(.5, .06, .8, '#9aa3a8', 1.6, FL + .25, y); pile(m, .45, .7, FL + .85, 1.6, y, ['#f4f1ea', '#d94f4f', '#e8dcc0']); } // 장보기 수레
    for (let i = 0; i < 5; i++) m.prism(Array.from({ length: 9 }, (_, k) => [1.95 + (.72 - i * .14) * Math.cos(k * .698), -13.7 + (.72 - i * .14) * Math.sin(k * .698)]), FL + .2 + i * .38, FL + .62 + i * .38, i % 2 ? '#3f6b3f' : '#355c37', '#4d7a48'); for (let i = 0; i < 16; i++) m.box(.1, .1, .1, ['#c62f2f', '#f1e9d8', '#d9a441'][i % 3], 1.95 + (.66 - i * .035) * Math.cos(i * 2.4), FL + .4 + i * .1, -13.7 + (.66 - i * .035) * Math.sin(i * 2.4)); // 겨울 나무 장식
    cloth(m, 5.3, -10.3, 1, 1.8, '#f3dfdc', [...goods.nut, '#6f665e', '#a39a8e']); }
  // 서쪽을 보는 줄과 동쪽을 보는 줄: 잡화, 선물
  navy(m, 5.3, -7.9, 1, 2.8, [...toy, ...goods.nut]); m.box(1, .84, 1.2, '#c9803c', 5.3, FL, -5.8, 0, '#d99a4a'); for (let i = 0; i < 5; i++) m.box(.42, .3, .42, '#c79a62', 5.1 + (i % 2) * .44, FL + .84 + (i > 3 ? .3 : 0), -6.1 + (i >> 1) * .3);
  for (const [y, h] of [[-8.6, 1.3], [-7.2, 1.15]]) { m.box(.7, h, 1.2, '#c79a62', 6.3, FL, y, 0, '#d9b98a'); pile(m, .6, 1.1, FL + h, 6.3, y, goods.gift); }
  cloth(m, 7.4, -12.2, .9, 2.3, '#efe9dc', ['#d99a3c', '#f1e3cf', '#e0b071', '#fff7e8']); m.box(.9, .9, 3.4, '#9c7a52', 7.4, FL, -9.3, 0, '#d7a869'); pile(m, .8, 3.2, FL + .9, 7.4, -9.3, ['#f4f4f0', '#e2602c', '#2b2220', '#dfe5e8', '#6a2a7b']); m.box(.9, .95, 1.5, '#a5abb0', 7.4, FL, -6.7, 0, '#8fa9a2'); m.box(.06, .42, .6, '#1c1f23', 7.3, FL + 1.05, -6.9); for (let i = 0; i < 6; i++) m.box(.07, .75, .07, i % 2 ? '#6d2436' : '#3b3f45', 7.2 + i * .1, FL + .2, -5.6);
  m.box(1, .86, .7, '#6fb4c9', 7.4, FL, -13.8, 0, '#eef3f4'); m.box(.42, .24, .42, '#2f6b3a', 7.25, FL + .86, -13.8, .4, '#d9423a'); // 수박 그림 냉동고
  // 가운데 통로들: 복분자 섬, 흰 양면 선반 둘, 묶음 상품 매대
  navy(m, 9.45, -8.6, 1.1, 7.4, null); m.box(.4, .3, 7.2, '#d7a869', 9.45, FL + .84, -8.6, 0, '#e0b981'); bottles(m, 9.45, -8.6, .3, 7.1, FL + 1.14, ['#c62f4a', '#5b2a72', '#1d1a22', '#a34a86', '#3f1d57']); for (const k of [-1, 1]) bottles(m, 9.45 + k * .36, -8.6, .26, 7.1, FL + .84, ['#5b2a72', '#a34a86', '#3f1d57', '#7a2f63', '#1d1a22', '#c62f4a']); m.box(.7, 1.35, .4, '#f2f2ef', 9.6, FL, -12.8); pile(m, .6, .3, FL + 1.35, 9.6, -12.8, ['#7a2430']);
  gondola(m, 11.8, -10.1, .95, 4.4, [goods.berry, sauce, [...goods.berry, '#e2702c'], goods.grain]); gondola(m, 14.1, -7.8, .95, 5, [['#f0b429', '#e8a21c', '#6a2a7b'], sauce, goods.berry, ['#2f3b33', '#f4f1ea', '#e9b13a']]); navy(m, 14.1, -11.7, 1, 2, ['#3f8f4f', '#c9453b', ...goods.nut]);
  navy(m, 16.7, -6.3, .9, 1.8, goods.salt); m.box(1, .06, 2.5, '#d9c9a8', 16.7, FL + .8, -8.7); for (const a of [-.45, .45]) for (const b of [-1.2, 1.2]) m.box(.07, .8, .07, '#1f2226', 16.7 + a, FL, -8.7 + b); m.box(.8, .36, 2.1, '#8fc0dc', 16.7, FL + .1, -8.7); pile(m, .9, 2.3, FL + .86, 16.7, -8.7, ['#f2c9cf', '#f4f1ea', '#d9423a', '#c98f4e']); navy(m, 16.8, -11.6, 1, 2.4, goods.nut); m.box(.8, .3, 2, '#c79a62', 16.8, FL + .95, -11.6, 0, '#e0b071');
  // 남쪽 벽: 냉장고 다섯 대와 그 위 현수막, 농부 얼굴 띠
  cool(m, 7.35, -14.95, 1.1, true, '#1d2024', '#2f6fb0'); cool(m, 9.6, -15, 3, true, '#e9eded'); cool(m, 11.8, -14.95, 1.2, true, '#1d2024', '#2f9e4c'); cool(m, 14.7, -15, 4.2, true, '#cfd4d6'); cool(m, 17.75, -14.95, 1.2, true, '#1d2024', '#2f9e4c'); m.box(1, .9, .55, '#7a4a30', 19, FL, -15.05, 0, '#8d5a3c'); pile(m, .9, .4, FL + .9, 19, -15.05, ['#2b2018', '#e9b13a', '#5f9d4a']);
  both(3.1, .72, (c, W, Hh) => { c.fillStyle = '#fbf3f3'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#35a7cf'; c.fillRect(0, 0, W, Hh * .16); c.fillStyle = '#d6307f'; c.fillRect(0, Hh * .86, W, Hh * .14); c.fillStyle = '#5b3a8c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `${Hh * .42}px ${FONT}`; c.fillText('고창 땅콩새싹 막걸리', W / 2, Hh * .52); }, 9.6, FL + 2.6, -15.35, SOUTH, par);
  both(6.8, .72, (c, W, Hh) => { const s = W / 9, q = ['#f0a03c', '#f6d9b8', '#e96a4a', '#f2c23c', '#f3e6d8']; for (let i = 0; i < 9; i++) { c.fillStyle = q[i % 5]; c.fillRect(i * s, 0, s, Hh); c.fillStyle = '#c98a63'; c.beginPath(); c.arc((i + .5) * s, Hh * .46, Hh * .17, 0, 7); c.fill(); c.fillStyle = ['#f4f1ea', '#5a7fb5', '#7fae5e'][i % 3]; c.beginPath(); c.arc((i + .5) * s, Hh, Hh * .32, Math.PI, 0); c.fill(); c.beginPath(); c.ellipse((i + .5) * s, Hh * .33, Hh * .24, Hh * .08, 0, 0, 7); c.fill(); } }, 15.3, FL + 2.6, -15.35, SOUTH, par);
  both(4.2, .7, word('고창방문을 환영합니다', '#f6e31c', '#1d3f8c', .6), 3.5, FL + 2.75, -15.35, SOUTH, par);
  // 동쪽 벽: 회색 붙박이 선반, 짙은 아래칸, 초록 안내판, 검은 천을 친 창고 문
  m.box(.5, .85, 8.4, '#262c3d', 19.4, FL, -10.4, 0, '#d7a869'); m.box(.06, 1.3, 8.4, '#8f9399', 19.62, FL + .85, -10.4); for (let i = 0; i <= 8; i++) m.box(.36, 1.3, .06, '#9a9ea4', 19.46, FL + .85, -14.6 + i * 1.05); for (let i = 0; i < 3; i++) { if (i) m.box(.36, .05, 8.4, '#d9c39a', 19.46, FL + .85 + i * .43, -10.4); pile(m, .3, 8.2, FL + .9 + i * .43, 19.42, -10.4, [...goods.gift, '#f4f1ea', '#f4f1ea', '#6fae3c', '#6a2a7b']); }
  m.box(.1, 2.1, 1.9, '#17191d', 19.6, FL, -4.9); for (const y of [-3.85, -5.95]) m.box(.16, 2.6, .14, '#c98f4e', 19.56, FL, y); m.box(.16, .16, 2.2, '#c98f4e', 19.56, FL + 2.1, -4.9);
  if (!p) board(8.4, .75, (c, W, Hh) => { [['#8fd14f', '62농부'], ['#e8f3d2', '우수관리인증'], ['#f0a03c', '고창 농산물'], ['#3f8fd0', '고창이엠푸드']].forEach(([b, t], i) => { c.fillStyle = b; c.fillRect(i * W / 4, 0, W / 4, Hh); c.fillStyle = i === 1 ? '#2f6b3a' : '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `${Hh * .4}px ${FONT}`; c.fillText(t, (i + .5) * W / 4, Hh * .53); }); }, 19.5, FL + 2.6, -10.4, WEST, par);
  // 북쪽 접이식 창 앞: 냉동고, 사물함, 말린 상품 걸이, 모자와 천연염색
  for (const [x, y] of [[11.75, -6.7], [11.75, -5]]) chest(m, x, y, 1, 1.5); chest(m, 14.1, -4.4, 1, 1); m.box(1, 1.9, .55, '#f1f0ea', 9.6, FL, -3.5); rack(m, 10.8, -3.5, 1.3, .45, ['#d9b98a', '#3fb8b0', '#d62f6b', '#f4f1ea'], 1.6, '#b9bec2', '#dfe2e4');
  if (!p) { rack(m, 13.1, -3.5, 1, .45, ['#d9b98a', '#8a5a34', '#c23b32'], 1.7, '#c79a62', '#d9b98a'); rack(m, 15.4, -3.6, 1.1, .4, ['#6f665e', '#f0ede6', '#8a7f74'], 1.9, '#d5d8da', '#eceeef'); m.box(1.1, 1.1, .5, '#8d5a3c', 16.8, FL, -3.6, 0, '#a56b45'); pile(m, 1, .4, FL + 1.1, 16.8, -3.6, ['#c9b28c', '#8a7f74', '#e8dcc0']); for (let i = 0; i < 6; i++) m.box(.2, 1.1, .05, tint[i % 5], 17.8 + i * .2, FL + .75, -3.75); m.box(1.3, .05, .05, '#b9bec2', 18.3, FL + 1.85, -3.75); }
  // 계산하는 곳, 땅콩빵 손수레, 커피
  m.box(3, .82, .8, '#f1f0ea', 7, FL, -2.7, 0, '#24272b'); m.box(3, .06, .86, '#c9ccd0', 7, FL + .8, -2.7, 0, '#24272b'); m.box(.4, .38, .08, '#1c1f23', 8, FL + 1, -2.5); m.box(.9, .06, .7, '#d99a4a', 5.1, FL + .8, -1.9); m.box(.7, .75, .06, '#e8b53a', 5.1, FL + .05, -2.2); pile(m, .8, .6, FL + .86, 5.1, -1.9, ['#e9b13a', '#c23b32', '#f2d06a']);
  m.box(.65, 1, 3.6, '#24272b', 4.9, FL, 1.3, 0, '#e9e4d8'); pile(m, .5, 3, FL + 1, 4.9, 1.3, ['#f4f1ea', '#c23b32', '#d9b98a', '#2a2c30']); m.box(.34, 1.55, .12, '#f4f4f1', 4.7, FL, -.9, .3); m.box(.3, .6, .04, '#2a3b4d', 4.68, FL + .85, -.98, .3); m.box(3, .9, .7, '#8d9296', 6.6, FL, 3.5, 0, '#c9ccd0'); for (const [x, w, c] of [[5.6, .5, '#1c1f23'], [6.3, .6, '#b9bec2'], [7.2, .4, '#1c1f23']]) m.box(w, .5, .5, c, x, FL + .9, 3.5);
  m.box(.7, .78, .7, '#f3d3d6', 3.9, FL, 2.9, 0, '#f7e3e4'); m.box(.9, 2.05, 1.5, '#20242b', 4.4, FL, 5, 0, '#14171b'); m.box(.92, .5, 1.52, '#f2c230', 4.4, FL + 1, 5); both(1.4, .4, word('커피 자판기', '#20242b', '#f4f1ea', .6), 4.4, FL + 2.35, 5, SOUTH, par);
  board(3.2, .7, (c, W, Hh) => { c.fillStyle = '#f7f6f2'; c.fillRect(0, 0, W, Hh); for (let i = 0; i < 4; i++) { c.fillStyle = '#d6d3cb'; c.fillRect(i * W / 4, 0, 2, Hh); c.fillStyle = ['#7a2430', '#c23b32', '#e8a21c', '#5a3218'][i]; c.fillRect((i + .55) * W / 4, Hh * .25, W * .035, Hh * .5); c.fillStyle = '#b5b1a8'; for (let j = 0; j < 4; j++) c.fillRect((i + .12) * W / 4, Hh * (.25 + j * .15), W * .08, 3); } }, 6.35, FL + 2.5, 3.95, SOUTH, par);
  both(1.5, .62, word('계산하는 곳', '#7fd046', '#1d3f2a', .5), 6.9, FL + 2.5, -3.6, SOUTH, par); both(1.7, .5, word('고창 로컬푸드', '#2b211c', '#f4f1ea', .5), 3.2, FL + 2.75, -4.6, SOUTH, par);
  // 땅콩빵 판매대와 조리실, 선물 탁자
  m.box(.75, .95, 3, '#f0c23a', 1.35, FL, 2.7, 0, '#c4894a'); m.box(.03, .3, 3, '#d9423a', 1.74, FL + .05, 2.7); m.box(.6, .32, 1.3, '#bcd3d6', 1.35, FL + .95, 3.4); pile(m, .5, 1.3, FL + .95, 1.35, 2, ['#d9b98a', '#c79a62', '#e8dcc0']); m.box(.12, 1.65, .4, '#f4f4f1', 1.35, FL, .75); m.box(.03, .7, .32, '#2a3b4d', 1.43, FL + .85, .75); cool(m, 1.15, -.15, .75, false, '#eef0f1'); m.box(.04, 1.4, .6, '#f3d95a', 1.55, FL + .3, -.15);
  both(5.2, .85, (c, W, Hh) => { c.fillStyle = '#f6e31c'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#4a2f22'; c.beginPath(); c.moveTo(0, Hh); for (let x = 0; x <= W; x += W / 60) c.lineTo(x, Hh * .84 + Math.sin(x / W * 44) * Hh * .035); c.lineTo(W, Hh); c.fill(); c.fillStyle = '#1f1b18'; c.beginPath(); c.ellipse(W * .1, Hh * .34, Hh * .15, Hh * .17, 0, 0, 7); c.ellipse(W * .1, Hh * .58, Hh * .19, Hh * .2, 0, 0, 7); c.fill(); c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = `${Hh * .5}px ${FONT}`; c.fillStyle = '#1f8f45'; c.fillText('고창에서 드시는', W * .19, Hh * .46); c.fillStyle = '#d9352c'; c.fillText('땅콩빵', W * .72, Hh * .46); }, .55, FL + 2.75, 4.2, EAST, par);
  for (const [x, y] of [[.45, 1.15], [11.8, -7.35], [8.2, -3.35]]) { m.box(.5, 1.7, .5, '#f0ece4', x, FL, y); m.box(.52, 1, .52, '#d2a268', x, FL + 1.7, y); }
  cloth(m, .9, -2, .9, 2.8, '#efe9dc', ['#d99a3c', '#f1e3cf', '#5a2f1d', '#d9b98a']); m.box(.5, 1.25, 2.8, '#9a6238', .2, FL, -2, 0, '#b0764a'); pile(m, .45, 2.7, FL + 1.25, .2, -2, ['#d99a3c', '#f1e3cf', '#e2602c']);
  m.box(1.1, 1.95, .8, '#f1f3f4', -6.9, FL, 5.8, 0, '#dfe4e6'); m.box(1.12, .5, .82, '#2b5fb0', -6.9, FL, 5.8); rack(m, -4.6, 6.2, 2.4, .6, ['#c79a62', '#e8dcc0', '#d9b98a'], 2, '#b9bec2', '#dfe2e4'); m.box(2.6, .85, .9, '#c9ccd0', -3, FL, 3, 0, '#e3e6e8'); m.box(.7, .4, .6, '#8d9296', -3.6, FL + .85, 3); m.box(.7, .4, .6, '#8d9296', -2.4, FL + .85, 3); m.box(.7, .85, 2.2, '#c9ccd0', -.6, FL, 3.2, 0, '#e3e6e8'); m.box(.5, .5, .5, '#2b5fb0', -.5, FL, 5.4);
  for (let i = 0; i < 3; i++) { m.box(.5, .45, .8, '#c3c8cc', 1.1, FL + .4, 5.2 + i * .42); m.box(.52, .06, .1, '#d9352c', 1.1, FL + .86, 4.85 + i * .42); } for (const [x, y, h] of [[-6.6, -4.3, 2], [-5.7, -4.2, 1], [-2.6, -4.3, 2], [-1.8, -4.2, 1]]) for (let i = 0; i < h; i++) m.box(.7, .45, .55, i ? '#d9b98a' : '#c79a62', x, FL + i * .46, y);
  // 북쪽 유리문과 그 너머(영상에 담기지 않은 곳)
  glass(m, .4, 7, 4.9, 7); both(4, .66, word('고창방문을 환영합니다', '#f6e31c', '#1d3f8c', .6), 2.6, FL + 2.7, 6.95, SOUTH, par); m.box(8.3, 1.4, .16, '#ded6c8', -3.8, FL, 7); m.box(3, 1.4, .16, '#ded6c8', 6.4, FL, 7); m.box(.16, 1.4, 6.9, '#ded6c8', 4.9, FL, 10.6);
};
{ const m = new Mass(); real(m, now, false); now.add(m.mesh()); const t = new Mass(); // 바깥 천막
  for (const [x, y] of [[-12.6, -4.6], [-9.2, -4.6], [-12.6, -13.4], [-9.2, -13.4]]) t.box(.09, 2.4, .09, '#dfe3e6', x, .06, y); t.loft([[-12.8, -13.6], [-9, -13.6], [-9, -4.4], [-12.8, -4.4]], 2.4, [[-10.95, -13], [-10.85, -13], [-10.85, -5], [-10.95, -5]], 3.1, '#f7f7f4'); t.box(1.1, .72, 2, '#7b5c46', -10.9, .06, -7.2); t.box(1.1, .72, 2, '#7b5c46', -10.9, .06, -10.8); nowOut.add(t.mesh());
}
{
  const m = new Mass(); real(m, plan, true); // 제안 배치: 지금 자리를 바탕으로 다섯 곳만 바꿈
  m.box(.9, 1.05, 4.6, '#ffd400', -7.2, FL, -10.6, 0, '#fff3bf'); m.box(.6, .35, 1.2, '#8d9296', -7.2, FL + 1.05, -9.6); pile(m, .6, 1.4, FL + 1.05, -7.2, -12, goods.nut); m.box(.75, 1.9, .75, '#eef1f2', -7.3, FL, -7.6); m.box(.04, 1.4, .6, '#9fc3cf', -6.9, FL + .3, -7.6); // 창구와 음료
  m.box(.08, 1.9, 3.8, '#a9794a', 1.35, FL, -10.6); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { m.box(.5, .56, .86, '#d2a268', 1.65, FL + .1 + j * .6, -12 + i * .93, 0, '#e8c896'); if (rnd() < .7) m.box(.1, .4, .5, '#7a5230', 1.92, FL + .16 + j * .6, -12 + i * .93); } // 맡김 선반
  const ring = (r, k = 20) => Array.from({ length: k }, (_, i) => [5.3 + r * Math.cos(i / k * 6.2832), -10.35 + r * Math.sin(i / k * 6.2832)]); m.prism(ring(1), FL, FL + .8, '#4b1d57', '#d7a869'); m.prism(ring(.5), FL + .8, FL + 1.3, '#4b1d57', '#d7a869'); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.2832, r = i % 2 ? .78 : .3; m.box(.24, .26, .24, [...goods.nut, ...goods.berry, '#9dbb5a'][i % 9], 5.3 + r * Math.cos(a), FL + (i % 2 ? .8 : 1.3), -10.35 + r * Math.sin(a), a); }
  for (const [x, y, h] of [[17.7, -3.7, 3], [18.75, -3.7, 2]]) for (let i = 0; i < h; i++) m.box(.95, .4, .9, ['#c79a62', '#b98a55', '#4b1d57'][i], x, FL + i * .41, y); m.box(1.6, 1, .7, '#4b1d57', 16.2, FL, -3.7, 0, '#efe6f1'); m.box(.36, .35, .1, '#1f2326', 15.8, FL + 1, -3.7); m.box(.6, .42, .45, '#c79a62', 16.55, FL + 1, -3.7); // 차에 싣는 상품, 택배와 간이 계산
  plan.add(m.mesh());
  board(8.4, 1.1, (c, W, Hh) => { c.fillStyle = '#4b1d57'; c.fillRect(0, 0, W, Hh); const n = 31, s = W / (n + 1); for (let i = 0; i < 62; i++) { const x = s * (i % n + 1), y = Hh * (i < n ? .27 : .72); c.fillStyle = ['#ffd400', '#f3e6cf', '#e9b98a'][i % 3]; c.beginPath(); c.arc(x, y - 6, 7, 0, 7); c.fill(); c.beginPath(); c.arc(x, y + 14, 10, Math.PI, 0); c.fill(); } }, 19.5, FL + 2.75, -10.4, WEST, plan);
  const t = new Mass(); t.quad([-8.2, 2.7, 13.4], [-11.4, 2.15, 13.4], [-11.4, 2.15, 7.4], [-8.2, 2.7, 7.4], '#ffd400'); t.quad([-8.2, 2.68, 7.4], [-11.4, 2.13, 7.4], [-11.4, 2.13, 13.4], [-8.2, 2.68, 13.4], '#d9b400'); t.box(.6, .1, 4.4, '#8a5a34', -8.6, 1.35, -10.6); for (const y of [-7.6, -13.2]) t.box(.08, 2.1, .08, '#4b1d57', -11.3, .06, y); for (const y of [-2.4, -4.8]) t.box(.6, .45, 1.8, '#8a5a34', -10.6, .06, y); planOut.add(t.mesh());
  board(5.6, .62, word('한 바퀴 돌고 찾는 땅콩빵', '#4b1d57', '#ffd400', .66), -11.44, 2.52, -10.4, WEST, planOut); board(6.4, .9, word('고창읍성 가는 길 270미터', '#ffd400', '#4b1d57', .56), 11, 1.6, -15.8, SOUTH, planOut);
}

/* ---------- 걷는 길 ---------- */
const spot = (() => { const m = new Mass(); m.flat(grow(S, 6), .5, '#ffd400'); const o = m.mesh(false); o.material = new T.MeshBasicMaterial({ color: '#ffd400', transparent: true, opacity: .55 }); near.add(o); return o; })();
const go = [[44, 9], [23, 9], [21.6, -1], [20.6, -25], [4, -22.6], [-2, -21.6], ...pairs(G.walk)];
const track = pts => { const d = [0]; for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const L = d[d.length - 1]; return { L, at(s) { s = ((s % L) + L) % L; let i = 1; while (d[i] < s) i++; const k = (s - d[i - 1]) / (d[i] - d[i - 1] || 1), a = pts[i - 1], b = pts[i], l = d[i] - d[i - 1] || 1; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, (b[1] - a[1]) / l, -(b[0] - a[0]) / l]; } }; };
const ribbon = (pts, w, off, col, z, flat) => { const t = track(pts), m = new Mass(), st = flat ? .4 : 3, n = Math.ceil(t.L / st); let p = null; for (let i = 0; i <= n; i++) { const [x, y, nx, ny] = t.at(Math.min(i * st, t.L - .001)), q = [x + nx * off, y + ny * off], e = k => { const a = q[0] + nx * k, b = q[1] + ny * k; return [a, flat ? z : H(a, b) + z, -b]; }, a = e(-w / 2), b = e(w / 2); if (p) m.quad(p[1], b, a, p[0], col); p = [a, b]; } const o = m.mesh(false); o.material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }); return o; };
const lineNear = new T.Group(), linePlan = new T.Group(); near.add(lineNear, linePlan);
lineNear.add(ribbon(go, 2.6, 1.8, '#ffd400', .7), ribbon(go, 2.6, -1.8, '#6a2a7b', .7));
const inGo = [[16, -18.4], [3.6, -18.2], [-8.4, -17.8], [-10, -15.8], [-10, -10.8], [-10.9, -11.4], [-11.2, -15.8], [-13, -21]], inBack = [[-13, -19.4], [0, -18.6], [3.2, -17.4], [3.3, -14], [2.9, -12.6], [2.9, -8.6], [3.7, -6.6], [4.2, -4.6], [8.4, -4.6], [8.4, -13.6], [18.2, -13.6], [18.2, -4.8], [15, -4.7], [15, -2.2], [18, .4], [25, 6]];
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
  const o = ['outside']; tag(o, '교흥길 쪽 정문', -10.4, 4.2, .2, 8); tag(o, '읍성 쪽 문', 3.6, -15.8, 3, 7); tag(o, '천막 자리', -10.9, -9, 3.5, 6, '', 'now'); tag(o, '성 가는 길 창구', -11.2, -10.6, 3.6, 8, 'go', 'plan'); tag(o, '남쪽 길 안내판', 11, -16, 2.6, 6, 'go', 'plan'); tag(o, '공영주차장', 34, 6, 3, 5); tag(o, '모양갤러리', -4, -44, 7, 3);
  const i = ['inside'], n = (t, x, y, p, z = 2.4) => tag(i, t, x, y, FL + z, p, '', 'now'), p = (t, x, y, q, k, z = 2.4) => tag(i, t, x, y, FL + z, q, k, 'plan');
  n('땅콩빵 판매대', 1.4, 2.9, 9, 3.4); n('계산하는 곳', 7, -2.7, 8, 1.7); n('쉼터|책과 보드게임', -3.4, -9.6, 8, 1.6); n('커피', 5, 1.4, 6, 1.7); n('선물 탁자', .7, -2, 6, 1.9); n('복분자와 술', 9.45, -8.6, 7, 1.6); n('냉장 진열장', 14.7, -15, 7, 2.3); n('농가 상품 선반', 19.4, -10.4, 6, 2.3); n('선물 묶음', 7.4, -10.4, 6, 1.7); n('포장 땅콩·나물', 5.3, -10.3, 6, 1.4); n('음료·기름', 11.8, -10.1, 5, 2); n('과자·가공품', 14.1, -7.8, 5, 2); n('묶음 상품', 16.7, -8.7, 4, 1.5); n('냉동고', 11.75, -5.6, 4, 1.3); n('천연염색·모자', 18.1, -3.7, 5, 2); n('조리실', -4, 4.2, 5, 1.4); n('확인하지 못한 곳', -1.6, 10.8, 3, 1.2);
  for (const m of ['now', 'plan']) { tag(i, '읍성 쪽 문', 3.6, -16.4, 1.3, 8, 'door', m); tag(i, '북쪽 유리문', 2.6, 7.3, 2, 7, 'door', m); } tag(i, '접이식 창', 14, -2.8, 1.3, 6, 'door', 'now'); tag(i, '주차장 쪽 출구', 15, -2.6, 1.3, 9, 'door', 'plan');
  p('성 가는 길 창구', -7.6, -10.6, 9, 'go', 2); p('음료·맛보기', -7.2, -7.4, 6, 'go', 2.4); p('맡김 선반', 1.6, -10.6, 8, 'back', 2.3); p('계절 매대', 5.3, -10.35, 9, 'back', 2); p('값의 까닭 벽', 19.4, -10.4, 8, 'back', 3.4); p('차에 싣는 상품', 18.2, -3.7, 7, 'back', 1.9); p('택배·간이 계산', 16.2, -3.7, 6, 'back', 1.6); p('땅콩빵은 지금 자리에서 굽기', 1.4, 2.9, 5, '', 3.4); p('쉼터', -3.4, -9.6, 4, '', 1.6);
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
