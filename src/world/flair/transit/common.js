import * as THREE from "three";
import { GLOW_FRAG, NOISE } from "../../shaders";

/* Shared pieces for the transit flair:
   - Shape: a tiny mesh builder with vertex colours and baked shading (the city is unlit, so form comes from the colours)
   - orient/hide: write InstancedMesh matrices without allocating
   - route3/at3: dense 3D polylines (Catmull-Rom through control points) sampled by distance
   - profile: speed along a path as a pure function of time, so reduced motion (t frozen) freezes everything in place
   - one pool of moving lights, one instanced mesh for wakes and light reflections on the lake, one static mesh,
     all created once per scene and flushed by the last transit module each frame. */

// ---------- geometry ----------
const KEY = new THREE.Vector3(-0.35, 0.82, 0.45).normalize(); // soft key light: the city glow from above and the lake side

export class Shape {
  constructor() { this.p = []; this.c = []; }

  // One triangle. col = [r, g, b] (shaded by its facing) or [r, g, b, 1] (emissive, unshaded).
  // `inside` is a point inside the solid; the triangle is wound to face away from it.
  tri(a, b, c, col, inside) {
    let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    if (inside) {
      const mx = (a[0] + b[0] + c[0]) / 3 - inside[0], my = (a[1] + b[1] + c[1]) / 3 - inside[1], mz = (a[2] + b[2] + c[2]) / 3 - inside[2];
      if (nx * mx + ny * my + nz * mz < 0) { const t = b; b = c; c = t; nx = -nx; ny = -ny; nz = -nz; }
    }
    const k = col[3] ? 1 : 0.56 + 0.3 * Math.max(0, nx * KEY.x + ny * KEY.y + nz * KEY.z) + 0.14 * ny;
    this.p.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) this.c.push(col[0] * k, col[1] * k, col[2] * k);
  }

  quad(a, b, c, d, col, inside) { this.tri(a, b, c, col, inside); this.tri(a, c, d, col, inside); }

  // Axis-aligned box. col is one colour or { top, bottom, side, front (+x), back (-x), left (-z), right (+z) }.
  box(x0, y0, z0, x1, y1, z1, col) {
    const f = (k) => (Array.isArray(col) ? col : col[k] || col.side);
    const m = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
    this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], f("top"), m);
    if (y0 > -0.5) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], f("bottom"), m);
    this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], f("front"), m);
    this.quad([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], f("back"), m);
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], f("left"), m);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], f("right"), m);
  }

  // A convex cross-section [[z, y], ...] (in order around) extruded along x from x0 to x1.
  // edgeCol(i) colours the side strip between profile points i and i+1; capCol colours the two ends (null: open).
  prism(prof, x0, x1, edgeCol, capCol) {
    let cz = 0, cy = 0;
    for (const [z, y] of prof) { cz += z; cy += y; }
    const m = [(x0 + x1) / 2, cy / prof.length, cz / prof.length];
    for (let i = 0; i < prof.length; i++) {
      const [za, ya] = prof[i], [zb, yb] = prof[(i + 1) % prof.length];
      const col = edgeCol(i);
      if (col) this.quad([x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb], col, m);
    }
    if (capCol) for (const x of [x0, x1]) for (let i = 1; i < prof.length - 1; i++) {
      this.tri([x, prof[0][1], prof[0][0]], [x, prof[i][1], prof[i][0]], [x, prof[i + 1][1], prof[i + 1][0]], capCol, m);
    }
  }

  // A flat quad on a side face: spans x0..x1 and runs from (ya, za) to (yb, zb) in the cross-section. Used for windows and stripes.
  panel(x0, x1, ya, za, yb, zb, col) {
    this.quad([x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb], col);
  }

  // Same panel on both sides (z and -z).
  panels(x0, x1, ya, za, yb, zb, col) { this.panel(x0, x1, ya, za, yb, zb, col); this.panel(x0, x1, ya, -za, yb, -zb, col); }

  // A convex outline [[x, y], ...] in the side view, extruded across z0..z1. edgeCol(i) colours the strip from point i to i+1.
  side(outline, z0, z1, edgeCol, sideCol) {
    let cx = 0, cy = 0;
    for (const [x, y] of outline) { cx += x; cy += y; }
    const m = [cx / outline.length, cy / outline.length, (z0 + z1) / 2];
    for (let i = 0; i < outline.length; i++) {
      const [xa, ya] = outline[i], [xb, yb] = outline[(i + 1) % outline.length];
      const col = edgeCol(i);
      if (col) this.quad([xa, ya, z0], [xb, yb, z0], [xb, yb, z1], [xa, ya, z1], col, m);
    }
    for (const z of [z0, z1]) for (let i = 1; i < outline.length - 1; i++) {
      this.tri([outline[0][0], outline[0][1], z], [outline[i][0], outline[i][1], z], [outline[i + 1][0], outline[i + 1][1], z], sideCol, m);
    }
  }

  // A convex outline [[x, z], ...] in plan, walls from y0 to y1, optional top. wallCol(i) colours wall i (or one colour).
  plan(outline, y0, y1, wallCol, topCol) {
    let cx = 0, cz = 0;
    for (const [x, z] of outline) { cx += x; cz += z; }
    cx /= outline.length; cz /= outline.length;
    const m = [cx, (y0 + y1) / 2, cz];
    for (let i = 0; i < outline.length; i++) {
      const [xa, za] = outline[i], [xb, zb] = outline[(i + 1) % outline.length];
      const col = typeof wallCol === "function" ? wallCol(i) : wallCol;
      if (col) this.quad([xa, y0, za], [xb, y0, zb], [xb, y1, zb], [xa, y1, za], col, m);
    }
    if (topCol) for (let i = 0; i < outline.length; i++) {
      const [xa, za] = outline[i], [xb, zb] = outline[(i + 1) % outline.length];
      this.tri([cx, y1, cz], [xa, y1, za], [xb, y1, zb], topCol, [cx, y0, cz]);
    }
  }

  // A box turned to face (ux, uz) in plan, centred on (x, z): halfLen along that direction, halfW across it.
  obox(x, z, ux, uz, halfLen, halfW, y0, y1, col) {
    const l = Math.hypot(ux, uz) || 1, ax = ux / l, az = uz / l;
    const c = (a, b) => [x + ax * a - az * b, z + az * a + ax * b];
    this.plan([c(halfLen, -halfW), c(halfLen, halfW), c(-halfLen, halfW), c(-halfLen, -halfW)], y0, y1, col, col);
  }

  // Append another shape moved by (dx, dy, dz).
  add(other, dx = 0, dy = 0, dz = 0) {
    for (let i = 0; i < other.p.length; i += 3) this.p.push(other.p[i] + dx, other.p[i + 1] + dy, other.p[i + 2] + dz);
    for (let i = 0; i < other.c.length; i++) this.c.push(other.c[i]);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
}

export const vehicleMaterial = () => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });

// An InstancedMesh for moving vehicles: never frustum-culled (its instances wander), matrices rewritten each frame.
export function fleet(shape, count, mat = vehicleMaterial()) {
  const m = new THREE.InstancedMesh(shape.geometry(), mat, Math.max(1, count));
  m.count = count;
  m.frustumCulled = false;
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < count; i++) hide(m, i);
  return m;
}

// Place instance i at (x, y, z) with its local +x along (fx, fy, fz), up kept near world up, then rolled about +x.
export function orient(mesh, i, x, y, z, fx, fy, fz, roll = 0, s = 1) {
  const a = mesh.instanceMatrix.array, o = i * 16;
  let l = Math.hypot(fx, fy, fz) || 1;
  fx /= l; fy /= l; fz /= l;
  let sx = -fz, sz = fx;
  l = Math.hypot(sx, sz) || 1;
  sx /= l; sz /= l;
  let sy = 0;
  let ux = -sz * fy, uy = sz * fx - sx * fz, uz = sx * fy;
  if (roll) {
    const c = Math.cos(roll), r = Math.sin(roll);
    const ux2 = ux * c + sx * r, uy2 = uy * c + sy * r, uz2 = uz * c + sz * r;
    sx = sx * c - ux * r; sy = sy * c - uy * r; sz = sz * c - uz * r;
    ux = ux2; uy = uy2; uz = uz2;
  }
  a[o] = fx * s; a[o + 1] = fy * s; a[o + 2] = fz * s; a[o + 3] = 0;
  a[o + 4] = ux * s; a[o + 5] = uy * s; a[o + 6] = uz * s; a[o + 7] = 0;
  a[o + 8] = sx * s; a[o + 9] = sy * s; a[o + 10] = sz * s; a[o + 11] = 0;
  a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
}

export function hide(mesh, i) {
  const a = mesh.instanceMatrix.array;
  a.fill(0, i * 16, i * 16 + 15);
  a[i * 16 + 13] = -50;
  a[i * 16 + 15] = 1;
}

// A point in the local frame of a vehicle (forward f, level side) at offsets along/up/side, written into out.
export function local(out, x, y, z, fx, fz, along, up, side) {
  const l = Math.hypot(fx, fz) || 1, ax = fx / l, az = fz / l;
  out.x = x + ax * along - az * side;
  out.y = y + up;
  out.z = z + az * along + ax * side;
  return out;
}

// ---------- paths ----------
// Dense 3D polyline through control points [[x, y, z], ...]; smooth: Catmull-Rom (centripetal) resampled every `step` units.
export function route3(pts, { smooth = true, step = 1.5, closed = false } = {}) {
  let P;
  if (smooth) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), closed, "centripetal");
    P = curve.getSpacedPoints(Math.max(2, Math.ceil(curve.getLength() / step)));
  } else P = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const n = P.length, xyz = new Float32Array(n * 3), cum = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    xyz[k * 3] = P[k].x; xyz[k * 3 + 1] = P[k].y; xyz[k * 3 + 2] = P[k].z;
    if (k) cum[k] = cum[k - 1] + P[k].distanceTo(P[k - 1]);
  }
  return { xyz, cum, len: cum[n - 1] };
}

export function at3(r, s, out) {
  const { xyz, cum } = r;
  s = Math.min(r.len, Math.max(0, s));
  let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
  const L = cum[hi] - cum[lo] || 1e-6, f = (s - cum[lo]) / L;
  const a = lo * 3, b = hi * 3;
  out.x = xyz[a] + (xyz[b] - xyz[a]) * f;
  out.y = xyz[a + 1] + (xyz[b + 1] - xyz[a + 1]) * f;
  out.z = xyz[a + 2] + (xyz[b + 2] - xyz[a + 2]) * f;
  out.tx = (xyz[b] - xyz[a]) / L; out.ty = (xyz[b + 1] - xyz[a + 1]) / L; out.tz = (xyz[b + 2] - xyz[a + 2]) / L;
  return out;
}

// Distance along a route closest to a map point (x, z), searched on the polyline's vertices.
export function nearestS(r, x, z) {
  let best = 1e18, s = 0;
  for (let k = 0; k < r.cum.length; k++) {
    const d = (r.xyz[k * 3] - x) ** 2 + (r.xyz[k * 3 + 2] - z) ** 2;
    if (d < best) { best = d; s = r.cum[k]; }
  }
  return s;
}

/* Position along a path as a pure function of time. Start at distance s0 with speed v0, then legs:
   { to: s, v: speed on arrival } changes speed at a constant rate on the way, { wait: seconds } stands still.
   at(t, out) fills out.s (distance), out.v (signed speed), out.dir (+1 / -1: direction of the latest move), out.tag. */
export function profile(s0, v0, legs) {
  const L = [];
  let s = s0, v = v0, t = 0, dir = 1;
  for (const g of legs) {
    if (g.wait != null) { L.push({ t0: t, T: g.wait, s0: s, v0: 0, a: 0, dir, tag: g.tag }); t += g.wait; v = 0; continue; }
    const ds = g.to - s, v1 = g.v ?? v;
    dir = Math.sign(ds) || dir;
    const T = (2 * Math.abs(ds)) / Math.max(1e-3, v + v1);
    L.push({ t0: t, T, s0: s, v0: v, a: (v1 - v) / T, dir, tag: g.tag });
    t += T; s = g.to; v = v1;
  }
  return {
    T: t, legs: L,
    at(tt, out) {
      tt = ((tt % t) + t) % t;
      let g = L[L.length - 1];
      for (let i = 0; i < L.length; i++) if (tt < L[i].t0 + L[i].T) { g = L[i]; break; }
      const u = tt - g.t0;
      out.s = g.s0 + g.dir * (g.v0 * u + 0.5 * g.a * u * u);
      out.v = g.dir * (g.v0 + g.a * u);
      out.dir = g.dir;
      out.tag = g.tag;
      out.u = g.T ? u / g.T : 0;
      return out;
    },
  };
}

// ---------- shared per-scene objects ----------
const POOL_VERT = /* glsl */ `
attribute vec3 aColor; attribute float aBlink; attribute float aSize; attribute float aMode;
uniform float uTime; uniform float uPx; uniform float uFogDensity;
varying vec3 vColor; varying float vFade;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float p = fract(uTime * 0.9 + aBlink), on = 1.0;
  if (aMode > 3.5) on = smoothstep(45.0, 140.0, -mv.z);                                     // 4: glow that only shows from afar
  else if (aMode > 2.5) on = step(p, 0.045) + step(0.14, p) * step(p, 0.185);                 // white wingtip strobe: double flash
  else if (aMode > 1.5) on = smoothstep(0.0, 0.05, p) * (1.0 - smoothstep(0.12, 0.3, p)); // red anti-collision beacon
  else if (aMode > 0.5) on = step(0.5, fract(uTime * 0.7 + aBlink));                     // slow blink
  vColor = aColor * on;
  float d = -mv.z * uFogDensity;
  vFade = 1.0 - exp(-d * d * 0.7);
  // running lights keep a minimum size, so boats, trains and aircraft still read as sparks of light from across the map
  float minPx = aMode > 3.5 ? aSize * 0.36 : min(2.6, aSize * 0.4);
  gl_PointSize = clamp(uPx * max(aSize * 60.0 / -mv.z, minPx), 1.5, 30.0);
  gl_Position = projectionMatrix * mv;
}`;

// Moving glowing points (headlights, running lights, strobes). Modes: 0 steady, 1 blink, 2 beacon, 3 strobe, 4 far-only glow
// (so a train or a ferry still reads as a string of light from across the map, without a blob on it up close).
export class LightPool {
  constructor(uniforms, max) {
    this.max = max; this.n = 0;
    this.P = new Float32Array(max * 3).fill(-1e4);
    this.C = new Float32Array(max * 3);
    this.S = new Float32Array(max).fill(6);
    this.B = new Float32Array(max);
    this.M = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aColor", new THREE.BufferAttribute(this.C, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aSize", new THREE.BufferAttribute(this.S, 1));
    g.setAttribute("aBlink", new THREE.BufferAttribute(this.B, 1));
    g.setAttribute("aMode", new THREE.BufferAttribute(this.M, 1));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      vertexShader: POOL_VERT, fragmentShader: GLOW_FRAG, uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.points.frustumCulled = false;
    this.colorDirty = true;
  }

  // Reserve n lights; returns the first index.
  add(n, { col = [1, 1, 1], size = 6, mode = 0, phase = 0, at = null } = {}) {
    const i0 = this.n;
    if (i0 + n > this.max) throw new Error("transit light pool is full");
    for (let i = i0; i < i0 + n; i++) {
      this.C.set(col, i * 3); this.S[i] = size; this.M[i] = mode; this.B[i] = typeof phase === "function" ? phase(i - i0) : phase;
      if (at) this.P.set(at, i * 3);
    }
    this.n += n;
    return i0;
  }

  pos(i, x, y, z) { const o = i * 3; this.P[o] = x; this.P[o + 1] = y; this.P[o + 2] = z; }
  at(i, v) { this.pos(i, v.x, v.y, v.z); }

  col(i, r, g, b) {
    const o = i * 3;
    if (this.C[o] !== r || this.C[o + 1] !== g || this.C[o + 2] !== b) { this.C[o] = r; this.C[o + 1] = g; this.C[o + 2] = b; this.colorDirty = true; }
  }

  flush() {
    const g = this.points.geometry;
    g.setDrawRange(0, this.n);
    g.attributes.position.needsUpdate = true;
    if (this.colorDirty) { g.attributes.aColor.needsUpdate = true; this.colorDirty = false; }
  }
}

const FX_VERT = /* glsl */ `
attribute vec4 aFx; attribute vec3 aTint;
varying vec2 vUv; varying vec4 vFx; varying vec3 vTint; varying vec3 vWorld;
void main(){
  vUv = vec2(position.x, position.z);
  vFx = aFx; vTint = aTint;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FX_FRAG = /* glsl */ `
uniform float uTime; uniform float uFogDensity;
varying vec2 vUv; varying vec4 vFx; varying vec3 vTint; varying vec3 vWorld;
${NOISE}
void main(){
  float u = vUv.x, v = vUv.y, a;
  if (vFx.x < 0.5) {
    // wake: the boat's stern sits at u = 0; a V of foam opens out behind it and fades
    float open = mix(0.16, 1.0, sqrt(u));
    float av = abs(v) / open;
    float arm = exp(-pow((av - 0.82) * 6.0, 2.0));
    float wash = exp(-av * av * 5.0) * (1.0 - smoothstep(0.0, 0.65, u));
    float n = vnoise(vec2(u * 24.0 - uTime * 1.8 + vFx.z * 13.0, av * 4.0 + vFx.z));
    a = (arm * (0.3 + 0.7 * n) + wash * (0.45 + 0.9 * n)) * pow(1.0 - u, 1.5) * (1.0 - smoothstep(0.92, 1.05, av));
  } else {
    // reflection of a light on the ripples: a broken streak from under the light toward the viewer
    float n = vnoise(vec2(u * 34.0 + vFx.z * 7.0, uTime * 1.7 + v * 2.2));
    float n2 = vnoise(vec2(u * 8.0 - uTime * 0.7, vFx.z * 3.0 + v * 0.7));
    a = exp(-v * v * 4.5) * pow(1.0 - u, 1.3) * smoothstep(0.32, 0.8, n * 0.7 + n2 * 0.5) * smoothstep(0.0, 0.04, u);
  }
  float d = length(vWorld - cameraPosition) * uFogDensity;
  gl_FragColor = vec4(vTint * a * vFx.y * exp(-d * d), 1.0);
}`;

// Wakes and light reflections: flat quads on the water, one instanced draw.
export class WaterFx {
  constructor(uniforms, max) {
    this.max = max; this.n = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -1, 1, 0, -1, 1, 0, 1, 0, 0, 1], 3));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    this.fx = new Float32Array(max * 4);
    this.tint = new Float32Array(max * 3);
    g.setAttribute("aFx", new THREE.InstancedBufferAttribute(this.fx, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aTint", new THREE.InstancedBufferAttribute(this.tint, 3).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      vertexShader: FX_VERT, fragmentShader: FX_FRAG, uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }), max);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.renderOrder = 1;
    this.streaks = []; // [index, x, z, height] for reflections, oriented toward the camera at flush time
    for (let i = 0; i < max; i++) hide(this.mesh, i);
  }

  add(kind, n, { col = [0.3, 0.34, 0.38], strength = 1 } = {}) {
    const i0 = this.n;
    if (i0 + n > this.max) throw new Error("transit water effects are full");
    for (let i = i0; i < i0 + n; i++) {
      this.fx.set([kind, strength, Math.random() * 10, 0], i * 4);
      this.tint.set(col, i * 3);
      if (kind === 1) this.streaks[i] = { x: 0, z: 0, h: 1, on: false };
    }
    this.n += n;
    return i0;
  }

  // A wake behind a boat at (x, z) heading (dx, dz); `back` is how far the stern is behind (x, z).
  wake(i, x, z, dx, dz, back, len, width, strength) {
    const l = Math.hypot(dx, dz) || 1, ux = -dx / l, uz = -dz / l;
    const a = this.mesh.instanceMatrix.array, o = i * 16;
    a[o] = ux * len; a[o + 1] = 0; a[o + 2] = uz * len; a[o + 3] = 0;
    a[o + 4] = 0; a[o + 5] = 1; a[o + 6] = 0; a[o + 7] = 0;
    a[o + 8] = -uz * width; a[o + 9] = 0; a[o + 10] = ux * width; a[o + 11] = 0;
    a[o + 12] = x + ux * back; a[o + 13] = -0.26; a[o + 14] = z + uz * back; a[o + 15] = 1;
    this.fx[i * 4 + 1] = strength;
  }

  // A reflection under a light at height h above the water; brightness `strength` (0 hides it).
  streak(i, x, z, h, strength) {
    const s = this.streaks[i];
    s.x = x; s.z = z; s.h = h; s.on = strength > 0.001;
    this.fx[i * 4 + 1] = strength;
  }

  off(i) { if (this.streaks[i]) this.streaks[i].on = false; else hide(this.mesh, i); this.fx[i * 4 + 1] = 0; }

  flush(cam) {
    const a = this.mesh.instanceMatrix.array;
    for (let i = 0; i < this.n; i++) {
      const s = this.streaks[i];
      if (!s) continue;
      if (!s.on) { hide(this.mesh, i); continue; }
      let dx = cam.x - s.x, dz = cam.z - s.z;
      const D = Math.hypot(dx, dz) || 1;
      dx /= D; dz /= D;
      // glints spread toward the viewer: long from low down, short from overhead
      const lift = cam.y / D;
      const len = Math.min(48, Math.max(2.5, D * 0.32 + s.h * 2)) / (1 + lift * 2.5), w = 0.32 + D * 0.0035;
      const o = i * 16;
      a[o] = dx * len; a[o + 1] = 0; a[o + 2] = dz * len; a[o + 3] = 0;
      a[o + 4] = 0; a[o + 5] = 1; a[o + 6] = 0; a[o + 7] = 0;
      a[o + 8] = -dz * w; a[o + 9] = 0; a[o + 10] = dx * w; a[o + 11] = 0;
      a[o + 12] = s.x; a[o + 13] = -0.25; a[o + 14] = s.z; a[o + 15] = 1;
    }
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.geometry.attributes.aFx.needsUpdate = true;
  }
}

// One set of shared objects per scene. Modules add to it in build(); the last module (see index.js) adds it to the scene and flushes it.
const perScene = new WeakMap();
export function transit(kit) {
  let s = perScene.get(kit.scene);
  if (!s) {
    s = { lights: new LightPool(kit.shared, 640), water: new WaterFx(kit.shared, 96), statics: new Shape() };
    perScene.set(kit.scene, s);
  }
  return s;
}

// A flair module whose state lives per scene (the page can build more than one City, e.g. React's double mount in dev).
// make(kit) returns { group, update(t, dt, city) }.
export function flairModule(id, make) {
  const states = new WeakMap();
  return {
    id,
    build(kit) {
      const s = make(kit);
      states.set(kit.scene, s);
      if (/[?&]snap\b/.test(window.location.search)) (window.__transit ||= {})[id] = s; // for screenshot scripts
      return s.group || null;
    },
    update(t, dt, city) { states.get(city.scene)?.update?.(t, dt, city); },
  };
}

// Last in the list: adds the shared lights, water effects and static pieces to the scene, and uploads them each frame.
export const TRANSIT_FX = flairModule("transit-fx", (kit) => {
  const T = transit(kit), group = new THREE.Group();
  group.add(T.lights.points, T.water.mesh);
  if (T.statics.p.length) group.add(new THREE.Mesh(T.statics.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  return { group, update(t, dt, city) { T.lights.flush(); T.water.flush(city.camera.position); } };
});
