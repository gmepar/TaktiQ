#!/usr/bin/env node
// TaktiQ Motor enclosure: builds the print-ready STL files without a CAD kernel.
// Every surface is meshed directly, holes included, and each mesh is checked to be watertight
// (every edge shared by exactly two triangles, consistent outward normals, positive volume).
// Usage: node generate-stl.mjs        → writes motor-shell.stl, motor-base.stl, motor-light-pipe.stl
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

/* ---------------- dimensions (mm) ----------------
   Shell coordinates: z = 0 is the shell's bottom rim, which sits on the top of the base disc.
   Outside matches the concept sheet: 44 → 40 mm taper over 60 mm, 3 mm status ring, sloped cap to 32.8 mm. */
const ARC = 10;                                        // segments per rounded corner
const SHELL_OUT = [{ z: 0, a: 22, r: 10 }, { z: 60, a: 20, r: 100 / 11 }, { z: 63, a: 20, r: 100 / 11 }, { z: 69, a: 16.4, r: 7.45 }];
const SHELL_IN = [{ z: 0, a: 20, r: 8 }, { z: 60, a: 18, r: 7.09 }, { z: 63, a: 18, r: 7.09 }, { z: 67, a: 15.6, r: 6 }]; // 2 mm walls and top
const PORT = { z: 12, r: 4.1 };                        // Ø8.2: M8 panel connector, +x face
const SLOT = { z0: 15, z1: 45, w: 3 };                 // 3 × 30 light-pipe slot, +y face
const SCREW = { z: 4, r: 1.6 };                        // Ø3.2: M3 screw into the base lip, -x and -y faces
const BUTTON_R = 4;                                    // Ø8 button hole in the top
const BASE = { r: 22, h: 10, magnetR: 16.2, magnetH: 7.2, boltR: 2.75, lipA: 19.6, lipR: 15, lipWall: 3, lipH: 7 };
const PIPE = { w: 2.7, len: 29.7, h: 2, flange: 1.5, flangeH: 0.8 };
const CIRCLE_N = 96;

/* ---------------- small vector helpers ---------------- */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => mul(a, 1 / Math.hypot(...a));
const centroid = (...ps) => mul(ps.reduce(add), 1 / ps.length);
const radial = p => [p[0], p[1], 0];

class Mesh {
  constructor() { this.tris = []; }
  /** Adds a triangle, flipped if needed so its normal points along `dir`. */
  tri(a, b, c, dir) {
    const n = cross(sub(b, a), sub(c, a));
    this.tris.push(dot(n, dir) < 0 ? [a, c, b] : [a, b, c]);
  }
  quad(a, b, c, d, dir) { this.tri(a, b, c, dir); this.tri(a, c, d, dir); }
}

/* ---------------- outlines ---------------- */
/** Rounded square, half-size a, corner radius r, CCW from +x. Flat edge after corner k: 0 → +y, 1 → -x, 2 → -y, 3 → +x. */
function roundedSquare({ z, a, r }) {
  const c = a - r, pts = [];
  [[c, c], [-c, c], [-c, -c], [c, -c]].forEach(([cx, cy], k) => {
    for (let j = 0; j <= ARC; j++) { const t = (k * 90 + 90 * j / ARC) * Math.PI / 180; pts.push([cx + r * Math.cos(t), cy + r * Math.sin(t), z]); }
  });
  return pts;
}
const FLAT_FACE = ['+y', '-x', '-y', '+x'];
const flatFaceAt = i => (i % (ARC + 1) === ARC ? FLAT_FACE[Math.floor(i / (ARC + 1))] : null);
const circle = (r, z, n = CIRCLE_N) => Array.from({ length: n }, (_, i) => { const t = 2 * Math.PI * i / n; return [r * Math.cos(t), r * Math.sin(t), z]; });
/** Stadium (slot) outline in 2D, long axis along the second coordinate. */
function stadium2(w, len, n = 12) {
  const r = w / 2, h = len / 2 - r, pts = [];
  for (let j = 0; j <= n; j++) { const t = Math.PI * j / n; pts.push([r * Math.cos(t), h + r * Math.sin(t)]); }
  for (let j = 0; j <= n; j++) { const t = Math.PI + Math.PI * j / n; pts.push([r * Math.cos(t), -h + r * Math.sin(t)]); }
  return pts;
}

/* ---------------- surface builders ---------------- */
/** Side wall between two rings with matching vertex order. `outward` = +1 for outer walls, -1 for cavity walls. */
function loft(m, A, B, outward, holedFaces = {}) {
  for (let i = 0; i < A.length; i++) {
    const j = (i + 1) % A.length, face = flatFaceAt(i);
    if (face && holedFaces[face]) { holedFaces[face]([A[i], A[j], B[j], B[i]]); continue; }
    m.quad(A[i], A[j], B[j], B[i], mul(radial(centroid(A[i], A[j], B[j], B[i])), outward));
  }
}
/** Band between two rings in one plane, matching vertex order. */
function band(m, A, B, dir) { for (let i = 0; i < A.length; i++) { const j = (i + 1) % A.length; m.quad(A[i], A[j], B[j], B[i], dir); } }
/** Filled convex polygon. */
function fan(m, loop, center, dir) { for (let i = 0; i < loop.length; i++) m.tri(center, loop[i], loop[(i + 1) % loop.length], dir); }
/** Planar region between an outer loop and one hole: bridge the hole to the outline, then ear-clip. */
function holed(m, outer, hole, center, dir) {
  const e1 = norm(sub(outer[0], center)), e2 = cross(norm(dir), e1);
  const wrap = L => L.map(p => { const d = sub(p, center); return { p, u: dot(d, e1), v: dot(d, e2) }; });
  const area = L => L.reduce((s, a, i) => { const b = L[(i + 1) % L.length]; return s + a.u * b.v - b.u * a.v; }, 0);
  const cr = (a, b, c) => (b.u - a.u) * (c.v - a.v) - (b.v - a.v) * (c.u - a.u);
  const crosses = (a, b, c, d) => {
    const d1 = cr(c, d, a), d2 = cr(c, d, b), d3 = cr(a, b, c), d4 = cr(a, b, d);
    return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
  };
  const O = wrap(outer), H = wrap(hole);
  if (area(O) < 0) O.reverse();                                          // outline counter-clockwise
  if (area(H) > 0) H.reverse();                                          // hole clockwise
  const edges = [O, H].flatMap(L => L.map((a, i) => [a, L[(i + 1) % L.length]]));
  const pairs = [];
  O.forEach((o, oi) => H.forEach((h, hi) => pairs.push([Math.hypot(o.u - h.u, o.v - h.v), oi, hi])));
  pairs.sort((x, y) => x[0] - y[0]);
  const bridge = pairs.find(([, oi, hi]) => edges.every(([a, b]) =>
    a === O[oi] || b === O[oi] || a === H[hi] || b === H[hi] || !crosses(O[oi], H[hi], a, b)));
  if (!bridge) throw new Error('no bridge between outline and hole');
  const [, oi, hi] = bridge;
  const V = [...O.slice(0, oi + 1), ...H.slice(hi), ...H.slice(0, hi + 1), ...O.slice(oi)];
  const inside = (q, a, b, c) => cr(a, b, q) >= -1e-9 && cr(b, c, q) >= -1e-9 && cr(c, a, q) >= -1e-9;
  while (V.length > 3) {
    let clipped = false;
    for (let i = 0; i < V.length && !clipped; i++) {
      const a = V[(i + V.length - 1) % V.length], b = V[i], c = V[(i + 1) % V.length];
      if (cr(a, b, c) <= 1e-12) continue;                                // reflex corner
      if (V.some(q => q !== a && q !== b && q !== c && inside(q, a, b, c))) continue;
      m.tri(a.p, b.p, c.p, dir); V.splice(i, 1); clipped = true;
    }
    if (!clipped) throw new Error('ear clipping failed');
  }
  m.tri(V[0].p, V[1].p, V[2].p, dir);
}
/** Hole wall between two matching loops; `towardAxis(p)` gives the direction from p to the hole's axis. */
function tube(m, A, B, towardAxis) {
  for (let i = 0; i < A.length; i++) { const j = (i + 1) % A.length; m.quad(A[i], A[j], B[j], B[i], towardAxis(centroid(A[i], A[j], B[j], B[i]))); }
}

/* ---------------- shell ---------------- */
function buildShell() {
  const m = new Mesh();
  const O = SHELL_OUT.map(roundedSquare), I = SHELL_IN.map(roundedSquare);
  // Holes through the tapered body walls, described in face coordinates (s = sideways, z = up).
  const halfOut = z => SHELL_OUT[0].a + (SHELL_OUT[1].a - SHELL_OUT[0].a) * z / SHELL_OUT[1].z;
  const halfIn = z => SHELL_IN[0].a + (SHELL_IN[1].a - SHELL_IN[0].a) * z / SHELL_IN[1].z;
  const onFace = (face, half, s, z) => ({ '+x': [half(z), s, z], '-x': [-half(z), s, z], '+y': [s, half(z), z], '-y': [s, -half(z), z] })[face];
  const sideways = { '+x': [0, 1, 0], '-x': [0, 1, 0], '+y': [1, 0, 0], '-y': [1, 0, 0] };
  const outwardOf = { '+x': [1, 0, 0], '-x': [-1, 0, 0], '+y': [0, 1, 0], '-y': [0, -1, 0] };
  const circle2 = (r, cz, n = 32) => Array.from({ length: n }, (_, i) => { const t = 2 * Math.PI * i / n; return [r * Math.cos(t), cz + r * Math.sin(t)]; });
  const slotMid = (SLOT.z0 + SLOT.z1) / 2, clampSlot = z => Math.min(Math.max(z, SLOT.z0 + SLOT.w / 2), SLOT.z1 - SLOT.w / 2);
  const holes = [
    { face: '+x', pts: circle2(PORT.r, PORT.z), axis: (s, z) => [-s, PORT.z - z] },
    { face: '-x', pts: circle2(SCREW.r, SCREW.z, 20), axis: (s, z) => [-s, SCREW.z - z] },
    { face: '-y', pts: circle2(SCREW.r, SCREW.z, 20), axis: (s, z) => [-s, SCREW.z - z] },
    { face: '+y', pts: stadium2(SLOT.w, SLOT.z1 - SLOT.z0).map(([s, z]) => [s, z + slotMid]), axis: (s, z) => [-s, clampSlot(z) - z] },
  ];
  const outerFaces = {}, innerFaces = {};
  for (const h of holes) {
    const outLoop = h.pts.map(([s, z]) => onFace(h.face, halfOut, s, z)), inLoop = h.pts.map(([s, z]) => onFace(h.face, halfIn, s, z));
    outerFaces[h.face] = quad => holed(m, quad, outLoop, centroid(...outLoop), outwardOf[h.face]);
    innerFaces[h.face] = quad => holed(m, quad, inLoop, centroid(...inLoop), mul(outwardOf[h.face], -1));
    const L = sideways[h.face];
    tube(m, outLoop, inLoop, p => { const [ds, dz] = h.axis(dot(p, L), p[2]); return add(mul(L, ds), [0, 0, dz]); });
  }
  loft(m, O[0], O[1], 1, outerFaces);
  loft(m, O[1], O[2], 1);
  loft(m, O[2], O[3], 1);
  loft(m, I[0], I[1], -1, innerFaces);
  loft(m, I[1], I[2], -1);
  loft(m, I[2], I[3], -1);
  band(m, O[0], I[0], [0, 0, -1]);                                       // bottom rim
  const top = SHELL_OUT[3].z, ceiling = SHELL_IN[3].z;
  const bTop = circle(BUTTON_R, top, 40), bIn = circle(BUTTON_R, ceiling, 40);
  holed(m, O[3], bTop, [0, 0, top], [0, 0, 1]);                          // top with button hole
  holed(m, I[3], bIn, [0, 0, ceiling], [0, 0, -1]);                      // ceiling
  tube(m, bTop, bIn, p => mul(radial(p), -1));
  return m;
}

/* ---------------- base: magnet disc with locating lip ---------------- */
function buildBase() {
  const m = new Mesh(), b = BASE, z0 = -b.h, zPocket = -b.h + b.magnetH;
  const rimBot = circle(b.r, z0), rimTop = circle(b.r, 0);
  const pocketBot = circle(b.magnetR, z0), pocketTop = circle(b.magnetR, zPocket);
  const boltBot = circle(b.boltR, zPocket), boltTop = circle(b.boltR, 0);
  const lipOut0 = roundedSquare({ z: 0, a: b.lipA, r: b.lipR }), lipOut1 = roundedSquare({ z: b.lipH, a: b.lipA, r: b.lipR });
  const inner = { a: b.lipA - b.lipWall, r: b.lipR - b.lipWall };
  const lipIn0 = roundedSquare({ z: 0, ...inner }), lipIn1 = roundedSquare({ z: b.lipH, ...inner });
  loft(m, rimBot, rimTop, 1);                                            // outer edge of the disc
  band(m, rimBot, pocketBot, [0, 0, -1]);                                // bottom face around the magnet
  loft(m, pocketBot, pocketTop, -1);                                     // magnet pocket wall
  band(m, pocketTop, boltBot, [0, 0, -1]);                               // pocket ceiling
  tube(m, boltBot, boltTop, p => mul(radial(p), -1));                    // bolt hole through the floor
  holed(m, rimTop, lipOut0, [0, 0, 0], [0, 0, 1]);                       // top of the disc around the lip
  loft(m, lipOut0, lipOut1, 1);
  band(m, lipOut1, lipIn1, [0, 0, 1]);                                   // top of the lip
  loft(m, lipIn0, lipIn1, -1);
  holed(m, lipIn0, boltTop, [0, 0, 0], [0, 0, 1]);                       // floor inside the lip (sensor board sits here)
  return m;
}

/* ---------------- light pipe insert ---------------- */
function buildLightPipe() {
  const m = new Mesh(), p = PIPE, lift = (pts, z) => pts.map(([x, y]) => [x, y, z]);
  const fl = stadium2(p.w + 2 * p.flange, p.len + 2 * p.flange), pi = stadium2(p.w, p.len);
  const fl0 = lift(fl, 0), fl1 = lift(fl, p.flangeH), pi1 = lift(pi, p.flangeH), pi2 = lift(pi, p.flangeH + p.h);
  fan(m, fl0, [0, 0, 0], [0, 0, -1]);
  loft(m, fl0, fl1, 1);
  band(m, fl1, pi1, [0, 0, 1]);
  loft(m, pi1, pi2, 1);
  fan(m, pi2, [0, 0, p.flangeH + p.h], [0, 0, 1]);
  return m;
}

/* ---------------- checks and output ---------------- */
function check(name, m) {
  const key = p => p.map(v => (Math.abs(v) < 5e-7 ? 0 : v).toFixed(6)).join(',');
  const edges = new Map();
  let volume = 0, degenerate = 0;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const [a, b, c] of m.tris) {
    volume += dot(a, cross(b, c)) / 6;
    if (Math.hypot(...cross(sub(b, a), sub(c, a))) < 1e-9) degenerate++;
    for (const p of [a, b, c]) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); }
    for (const [p, q] of [[a, b], [b, c], [c, a]]) { const k = key(p) + '|' + key(q); edges.set(k, (edges.get(k) || 0) + 1); }
  }
  let open = 0;
  for (const [k, n] of edges) { const [p, q] = k.split('|'); if (n !== 1 || edges.get(q + '|' + p) !== 1) open++; }
  const size = hi.map((v, i) => +(v - lo[i]).toFixed(2));
  console.log(`${name}: ${m.tris.length} triangles, size ${size.join(' × ')} mm, volume ${(volume / 1000).toFixed(2)} cm³, ` +
    `bad edges ${open}, degenerate ${degenerate}`);
  if (open || degenerate || volume <= 0) throw new Error(`${name} is not a clean closed mesh`);
}
function writeStl(file, m, transform = p => p) {
  const buf = Buffer.alloc(84 + 50 * m.tris.length);
  buf.write('TaktiQ Motor enclosure, units mm', 0, 'ascii');
  buf.writeUInt32LE(m.tris.length, 80);
  let o = 84;
  for (const t of m.tris) {
    const [a, b, c] = t.map(transform), n = norm(cross(sub(b, a), sub(c, a)));
    for (const v of [n, a, b, c]) for (const x of v) { buf.writeFloatLE(x, o); o += 4; }
    o += 2;
  }
  writeFileSync(join(HERE, file), buf);
}

const shell = buildShell(), base = buildBase(), pipe = buildLightPipe();
check('motor-shell', shell);
check('motor-base', base);
check('motor-light-pipe', pipe);
// Print orientation: shell upside down on its flat top, base magnet side down, light pipe flange down.
const top = SHELL_OUT[3].z;
writeStl('motor-shell.stl', shell, ([x, y, z]) => [x, -y, top - z]);
writeStl('motor-base.stl', base, ([x, y, z]) => [x, y, z + BASE.h]);
writeStl('motor-light-pipe.stl', pipe);
console.log('wrote motor-shell.stl, motor-base.stl, motor-light-pipe.stl');
