import { NOISE, FOG, SHADOW } from "../../shaders";

/* Shared toolkit for the civic landmarks. Every civic module pushes its non-block geometry (shells, roofs, colonnades,
   domes, pools) into one collector; the last entry in CIVIC flushes it as a single mesh with one material, plus one
   set of glowing lights. That keeps all civic extras to two draw calls.

   Every vertex carries a surface kind (see K) and a colour. uv is in map units: u runs along the surface, v up it. */

export const K = {
  MATTE: 0, // stone or concrete under moonlight
  FLOOD: 1, // floodlit from below: v is the height above the lamps
  RIBS: 2, // Toronto City Hall's ribbed precast concrete backs, floodlit
  COPPER: 3, // standing-seam copper roof: u along the eave, v up the slope
  GLOW: 4, // flat emissive colour (above 1 blooms)
  BAND: 5, // City Hall council chamber clerestory: lit glass between V-shaped struts (v 0..1)
  WATER: 6, // reflecting pool; ice in the winter look
  LATTICE: 7, // Roy Thomson Hall's glass skin: diamond mullions over a lit interior
  ARCHES: 8, // stone wall with lit round-arched openings (u, v in units)
  CLOCK: 9, // lit clock dial: uv -1..1 across the face
  SLATS: 10, // lit glass behind vertical fins (u in units, v 0..1)
};

const VERT = /* glsl */ `
attribute float aKind; attribute vec3 aCol;
varying vec3 vWorld; varying vec3 vN; varying vec2 vUv; varying float vKind; varying vec3 vCol;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vUv = uv; vKind = aKind; vCol = aCol;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */ `
uniform float uTime; uniform vec3 uMoonDir; uniform vec3 uHorizon; uniform float uSnow; uniform float uWet; uniform float uWin;
varying vec3 vWorld; varying vec3 vN; varying vec2 vUv; varying float vKind; varying vec3 vCol;
${NOISE}${FOG}${SHADOW}
float aaStripe(float x, float w, float e){ float d = abs(fract(x) - 0.5); return 1.0 - smoothstep(w - e, w + e, d); }
void main(){
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  float k = floor(vKind + 0.5);
  vec3 v = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - abs(dot(v, n)), 3.0);
  float ml = moonLit(vWorld + n * 0.6);
  float moon = max(dot(n, normalize(uMoonDir)), 0.0) * ml;
  float sky = 0.5 + 0.5 * n.y;
  vec3 c = vCol;
  vec3 col;
  float ex = max(fwidth(vUv.x), 1e-4), ey = max(fwidth(vUv.y), 1e-4);
  float snowy = uSnow * smoothstep(0.35, 0.7, n.y);
  vec3 snow = vec3(0.5, 0.53, 0.62) * (0.7 + 0.4 * ml);
  if (k < 0.5) {
    col = mix(c * (0.42 + 0.3 * sky + 0.55 * moon), snow, snowy * 0.9);
  } else if (k < 1.5) {
    float flood = exp(-max(vUv.y, 0.0) * 0.42);
    col = c * (0.34 + 0.2 * sky + 0.16 * moon) + c * vec3(1.0, 0.82, 0.6) * 1.25 * flood;
    col = mix(col, snow, snowy * 0.9);
  } else if (k < 2.5) {
    // vertical precast ribs about 1.5 m apart, each catching the floodlight on one flank
    float p = vUv.x / 0.3, fp = fract(p);
    float rib = smoothstep(0.0, 0.18, fp) * (1.0 - smoothstep(0.55, 0.75, fp));
    float shadeR = mix(0.62, 1.15, rib);
    float far = smoothstep(0.15, 0.5, ex / 0.3);
    shadeR = mix(shadeR, 0.9, far);
    float flood = 0.28 + 0.9 * exp(-max(vUv.y, 0.0) * 0.16);
    // white marble chips in the panels glint under the lamps
    float spark = step(0.985, hash2(floor(vUv * vec2(10.0, 12.0)))) * (1.0 - far) * 0.6;
    col = c * shadeR * (flood + 0.35 * moon) + vec3(0.9, 0.92, 1.0) * spark * flood * 0.25;
  } else if (k < 3.5) {
    // patinated copper: batten seams up the slope, streaks, a little moon sheen, snow on the gentler slopes
    float seam = aaStripe(vUv.x / 0.22 + 0.5, 0.06, ex / 0.22);
    float streak = 0.85 + 0.3 * vnoise(vec2(vUv.x * 3.0, vUv.y * 0.4));
    col = c * streak * (0.5 + 0.25 * sky + 0.7 * moon) * (1.0 - 0.3 * seam);
    col += vec3(0.25, 0.3, 0.32) * pow(max(dot(reflect(-v, n), normalize(uMoonDir)), 0.0), 18.0) * ml * 0.25;
    col += uHorizon * 0.08 * fres;
    col = mix(col, snow, uSnow * smoothstep(0.6, 0.9, n.y) * 0.85);
  } else if (k < 4.5) {
    col = c;
  } else if (k < 5.5) {
    // 23 pairs of V-shaped struts carry the dome; the glazing between them glows
    float s = fract(vUv.x), t = clamp(vUv.y, 0.0, 1.0);
    float d = abs(abs(s - 0.5) - 0.5 * t);
    float strut = 1.0 - smoothstep(0.035, 0.035 + fwidth(s) * 1.5, d);
    float mull = aaStripe(t * 3.0, 0.05, fwidth(t) * 3.0) * 0.4;
    col = mix(c * (0.85 + 0.3 * t), vec3(0.08, 0.08, 0.09), max(strut, mull));
  } else if (k < 6.5) {
    // reflecting pool: dark water carrying the square's lights; in winter it is a skating rink
    float rip = vnoise(vec2(vWorld.x * 1.3, vWorld.z * 0.25 + uTime * 0.3));
    vec3 water = mix(vec3(0.006, 0.01, 0.02), uHorizon * 0.5, pow(1.0 - max(v.y, 0.0), 3.0));
    float cols = pow(vnoise(vec2(vWorld.x * 0.9, 3.7)), 3.0) * 1.6;
    water += c * cols * smoothstep(0.45, 0.85, rip) * 0.22;
    vec3 ice = vec3(0.42, 0.47, 0.56) * (0.85 + 0.15 * vnoise(vWorld.xz * 3.0));
    ice += vec3(1.0, 0.85, 0.7) * 0.08 * cols;
    col = mix(water, ice, uSnow);
  } else if (k < 7.5) {
    // diamond-patterned glass skin over a lit hall, darker at grazing angles where it mirrors the sky
    vec2 q = vec2(vUv.x + vUv.y, vUv.x - vUv.y) / 0.9;
    float fe = max(ex, ey) / 0.9;
    float mull = max(aaStripe(q.x, 0.05, fe), aaStripe(q.y, 0.05, fe));
    float inner = 0.55 + 0.45 * vnoise(vWorld.xz * 0.35 + vec2(0.0, vWorld.y * 0.5));
    vec3 glass = mix(c * inner, uHorizon * 0.55 + vec3(0.02, 0.03, 0.05), clamp(0.15 + 0.7 * fres, 0.0, 1.0));
    col = mix(glass, vec3(0.05, 0.055, 0.07) + c * 0.08, mull * 0.85);
  } else if (k < 8.5) {
    // stone with lit round-arched openings, 1.3 units apart, 2.1 tall
    vec2 cell = vec2(1.3, 2.6);
    vec2 g = vUv / cell, id = floor(g), p = fract(g) * cell;
    float e = max(ex, ey);
    float dx = abs(p.x - 0.65), hw = 0.34;
    float body = (1.0 - smoothstep(hw - e, hw + e, dx)) * smoothstep(0.1 - e, 0.1 + e, p.y) * (1.0 - smoothstep(1.85 - e, 1.85 + e, p.y));
    float cap = (1.0 - smoothstep(hw - e, hw + e, length(vec2(dx, p.y - 1.85)))) * step(1.85, p.y);
    float w = max(body, cap);
    float flood = exp(-max(vUv.y, 0.0) * 0.4);
    vec3 stone = c * (0.4 + 0.25 * sky + 0.4 * moon) + c * vec3(1.0, 0.8, 0.55) * flood;
    vec3 lit = vec3(1.0, 0.74, 0.42) * (0.75 + 0.35 * hash2(id + 7.0)) * uWin;
    col = mix(stone, lit, w * mix(1.0, 0.45, smoothstep(0.1, 0.4, e)));
  } else if (k < 9.5) {
    // clock dial: warm translucent face, a ring of minute marks and two hands
    vec2 q = vUv;
    float r = length(q), e = fwidth(r) * 1.5;
    float face = 1.0 - smoothstep(0.92 - e, 0.92 + e, r);
    float rim = smoothstep(0.84 - e, 0.84 + e, r) * face;
    float a = atan(q.x, q.y);
    float ticks = rim * aaStripe(a / 6.2831853 * 12.0, 0.08, 0.02);
    float tm = uTime / 60.0 + 13.0 + 1.0 / 6.0;
    float am = tm * 6.2831853, ah = tm / 12.0 * 6.2831853;
    vec2 dm = vec2(sin(am), cos(am)), dh = vec2(sin(ah), cos(ah));
    float hm = (1.0 - smoothstep(0.035 - e, 0.035 + e, abs(dot(q, vec2(dm.y, -dm.x))))) * step(0.0, dot(q, dm)) * step(dot(q, dm), 0.78);
    float hh = (1.0 - smoothstep(0.05 - e, 0.05 + e, abs(dot(q, vec2(dh.y, -dh.x))))) * step(0.0, dot(q, dh)) * step(dot(q, dh), 0.5);
    col = mix(c * 0.15, c, face);
    col = mix(col, vec3(0.06, 0.05, 0.04), max(max(hm, hh), ticks) * face);
  } else {
    // vertical fins in front of lit glass
    float fin = aaStripe(vUv.x / 0.35 + 0.5, 0.12, ex / 0.35);
    col = mix(c * (0.7 + 0.3 * vUv.y), vec3(0.05, 0.05, 0.06), fin);
  }
  gl_FragColor = vec4(fogged(col, vWorld), 1.0);
}`;

class Parts {
  constructor(kit) {
    this.kit = kit;
    this.pos = []; this.nor = []; this.uv = []; this.kind = []; this.col = []; this.idx = [];
    this.lp = []; this.lc = []; this.lb = []; this.ls = [];
  }

  vert(p, n, u, v, k, c) {
    this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.uv.push(u, v);
    this.kind.push(k); this.col.push(c[0], c[1], c[2]);
    return this.pos.length / 3 - 1;
  }

  // flat quad a-b-c-d (any winding; the material lights both sides), uv per corner
  quad(a, b, c, d, uvs, k, col) {
    const n = norm(cross(sub(b, a), sub(d, a)));
    const i = [a, b, c, d].map((p, j) => this.vert(p, n, uvs[j][0], uvs[j][1], k, col));
    this.idx.push(i[0], i[1], i[2], i[0], i[2], i[3]);
  }

  tri(a, b, c, uvs, k, col) {
    const n = norm(cross(sub(b, a), sub(c, a)));
    const i = [a, b, c].map((p, j) => this.vert(p, n, uvs[j][0], uvs[j][1], k, col));
    this.idx.push(i[0], i[1], i[2]);
  }

  // smooth grid surface: P[row][col] = [x, y, z], U and V the same shape
  grid(P, U, V, k, col) {
    const nr = P.length, nc = P[0].length, base = this.pos.length / 3;
    const N = P.map((row, i) => row.map((_, j) => {
      const du = sub(P[i][Math.min(nc - 1, j + 1)], P[i][Math.max(0, j - 1)]);
      const dv = sub(P[Math.min(nr - 1, i + 1)][j], P[Math.max(0, i - 1)][j]);
      return cross(du, dv);
    }));
    // a collapsed row (the apex of a dome) borrows its neighbour's normals, keeping the same facing as its triangles
    for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) {
      let n = N[i][j];
      if (len(n) < 1e-9) n = N[i > 0 ? i - 1 : Math.min(nr - 1, i + 1)][j];
      if (len(n) < 1e-9) n = [0, 1, 0];
      this.vert(P[i][j], norm(n), U[i][j], V[i][j], k, col);
    }
    for (let i = 0; i < nr - 1; i++) for (let j = 0; j < nc - 1; j++) {
      const a = base + i * nc + j, b = a + 1, c = a + nc + 1, d = a + nc;
      this.idx.push(a, b, c, a, c, d);
    }
  }

  // vertical surface along a polyline [[x, z], ...] from y0 to y1; u = distance along it, v = y - vBase
  wall(pts, y0, y1, k, col, { vBase = y0, uOff = 0, closed = false } = {}) {
    const p = closed ? [...pts, pts[0]] : pts;
    const U = [[], []], P = [[], []], V = [[], []];
    let s = uOff;
    p.forEach(([x, z], j) => {
      if (j) s += Math.hypot(x - p[j - 1][0], z - p[j - 1][1]);
      P[0].push([x, y0, z]); P[1].push([x, y1, z]);
      U[0].push(s); U[1].push(s); V[0].push(y0 - vBase); V[1].push(y1 - vBase);
    });
    this.grid(P, U, V, k, col);
    return s;
  }

  // surface of revolution about (cx, cz): prof = [[r, y], ...], angles a0..a1; u = arc length at radius uR
  lathe(cx, cz, prof, k, col, { a0 = 0, a1 = Math.PI * 2, segs = 48, uR = null, vMode = "y", vScale = 1, vOff = 0 } = {}) {
    const P = [], U = [], V = [];
    const R = uR ?? Math.max(...prof.map((q) => q[0]));
    let acc = 0;
    prof.forEach(([r, y], i) => {
      if (i) acc += Math.hypot(r - prof[i - 1][0], y - prof[i - 1][1]);
      const row = [], ur = [], vr = [];
      for (let j = 0; j <= segs; j++) {
        const a = a0 + ((a1 - a0) * j) / segs;
        row.push([cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]);
        ur.push(a * R); vr.push(((vMode === "y" ? y : acc) - vOff) * vScale);
      }
      P.push(row); U.push(ur); V.push(vr);
    });
    this.grid(P, U, V, k, col);
  }

  // box centred on (cx, cz), from y0 up by h, half sizes hx, hz, turned by rot (radians, map-plane)
  box(cx, y0, cz, hx, h, hz, k, col, { rot = 0, top = true, topKind = k, topCol = col, vBase = y0 } = {}) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const at = (u, w, y) => [cx + u * c - w * s, y, cz + u * s + w * c];
    const corners = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]];
    for (let i = 0; i < 4; i++) {
      const [u0, w0] = corners[i], [u1, w1] = corners[(i + 1) % 4];
      const L = Math.hypot(u1 - u0, w1 - w0);
      this.quad(at(u0, w0, y0), at(u1, w1, y0), at(u1, w1, y0 + h), at(u0, w0, y0 + h), [[0, y0 - vBase], [L, y0 - vBase], [L, y0 + h - vBase], [0, y0 + h - vBase]], k, col);
    }
    if (top) this.quad(at(-hx, -hz, y0 + h), at(hx, -hz, y0 + h), at(hx, hz, y0 + h), at(-hx, hz, y0 + h), [[0, 0], [hx * 2, 0], [hx * 2, hz * 2], [0, hz * 2]], topKind, topCol);
  }

  // prism over a polygon [[x, z], ...] with a flat top
  prism(pts, y0, y1, k, col, { top = true, topKind = k, topCol = col } = {}) {
    this.wall(pts, y0, y1, k, col, { closed: true });
    if (!top) return;
    this.cap(pts, y1, topKind, topCol);
  }

  cap(pts, y, k, col) {
    const T = this.kit.THREE;
    const tris = T.ShapeUtils.triangulateShape(pts.map(([x, z]) => new T.Vector2(x, z)), []);
    const base = this.pos.length / 3;
    pts.forEach(([x, z]) => this.vert([x, y, z], [0, 1, 0], x, z, k, col));
    for (const [a, b, c] of tris) this.idx.push(base + a, base + b, base + c);
  }

  // hipped roof over a rectangle. The top is rx by rz (half sizes): by default a ridge along the longer side with
  // 45-degree hips; rx = rz = 0 gives a pyramid, both above 0 a flat-topped (mansard-like) roof.
  // Gives four sloped faces; u runs along each eave, v up the slope.
  hip(cx, cz, hx, hz, y0, h, k, col, { rot = 0, rx = Math.max(0, hx - hz), rz = Math.max(0, hz - hx), topKind = k, topCol = col } = {}) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const at = (u, w, y) => [cx + u * c - w * s, y, cz + u * s + w * c];
    const e = [at(-hx, -hz, y0), at(hx, -hz, y0), at(hx, hz, y0), at(-hx, hz, y0)];
    const t = [at(-rx, -rz, y0 + h), at(rx, -rz, y0 + h), at(rx, rz, y0 + h), at(-rx, rz, y0 + h)];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, L = dist(e[i], e[j]);
      const sl = dist(mid(e[i], e[j]), mid(t[i], t[j]));
      const a = proj(e[i], e[j], t[i]), b = proj(e[i], e[j], t[j]);
      if (dist(t[i], t[j]) < 1e-4) this.tri(e[i], e[j], t[i], [[0, 0], [L, 0], [a, sl]], k, col);
      else this.quad(e[i], e[j], t[j], t[i], [[0, 0], [L, 0], [b, sl], [a, sl]], k, col);
    }
    if (rx > 1e-4 && rz > 1e-4) this.quad(t[0], t[1], t[2], t[3], [[0, 0], [rx * 2, 0], [rx * 2, rz * 2], [0, rz * 2]], topKind, topCol);
  }

  // gabled roof: ridge along local x the full length, triangular ends in endKind
  gable(cx, cz, hx, hz, y0, h, k, col, { rot = 0, endKind = K.MATTE, endCol = col } = {}) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const at = (u, w, y) => [cx + u * c - w * s, y, cz + u * s + w * c];
    const sl = Math.hypot(hz, h);
    this.quad(at(-hx, -hz, y0), at(hx, -hz, y0), at(hx, 0, y0 + h), at(-hx, 0, y0 + h), [[0, 0], [hx * 2, 0], [hx * 2, sl], [0, sl]], k, col);
    this.quad(at(hx, hz, y0), at(-hx, hz, y0), at(-hx, 0, y0 + h), at(hx, 0, y0 + h), [[0, 0], [hx * 2, 0], [hx * 2, sl], [0, sl]], k, col);
    this.tri(at(-hx, -hz, y0), at(-hx, hz, y0), at(-hx, 0, y0 + h), [[0, 0], [hz * 2, 0], [hz, h]], endKind, endCol);
    this.tri(at(hx, hz, y0), at(hx, -hz, y0), at(hx, 0, y0 + h), [[0, 0], [hz * 2, 0], [hz, h]], endKind, endCol);
  }

  // sloped band between two rings of [x, z] with the same number of points (mansards): lower at y0, upper at y1
  loft(lower, upper, y0, y1, k, col) {
    const P = [[], []], U = [[], []], V = [[], []];
    let s = 0;
    const lo = [...lower, lower[0]], up = [...upper, upper[0]];
    lo.forEach(([x, z], j) => {
      if (j) s += Math.hypot(x - lo[j - 1][0], z - lo[j - 1][1]);
      const sl = Math.hypot(up[j][0] - x, up[j][1] - z, y1 - y0);
      P[0].push([x, y0, z]); P[1].push([up[j][0], y1, up[j][1]]);
      U[0].push(s); U[1].push(s); V[0].push(0); V[1].push(sl);
    });
    this.grid(P, U, V, k, col);
  }

  // rectangular tube swept along a path of [x, y, z] points; side = horizontal axis of the cross-section
  sweep(path, w, h, k, col, { side = null } = {}) {
    const rows = [[], [], [], [], []], U = [[], [], [], [], []], V = [[], [], [], [], []];
    let acc = 0;
    path.forEach((p, i) => {
      if (i) acc += dist(p, path[i - 1]);
      const t = norm(sub(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)]));
      const sd = side ? norm(side) : norm(cross(t, [0, 1, 0]));
      const up = norm(cross(sd, t));
      const off = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2]];
      off.forEach(([a, b], r) => {
        rows[r].push([p[0] + sd[0] * a + up[0] * b, p[1] + sd[1] * a + up[1] * b, p[2] + sd[2] * a + up[2] * b]);
        U[r].push(r * w); V[r].push(acc);
      });
    });
    // one strip per side of the tube, so every face keeps hard edges
    for (let r = 0; r < 4; r++) this.grid([rows[r], rows[r + 1]], [U[r], U[r + 1]], [V[r], V[r + 1]], k, col);
  }

  light(x, y, z, c, size = 10, blink = 0) {
    this.lp.push(x, y, z); this.lc.push(c[0], c[1], c[2]); this.lb.push(blink); this.ls.push(size);
  }

  flush() {
    const { THREE, shared } = this.kit;
    const g = new THREE.Group();
    if (this.idx.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
      geo.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
      geo.setAttribute("aKind", new THREE.Float32BufferAttribute(this.kind, 1));
      geo.setAttribute("aCol", new THREE.Float32BufferAttribute(this.col, 3));
      geo.setIndex(this.idx);
      geo.computeBoundingSphere();
      const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: shared, side: THREE.DoubleSide, extensions: { derivatives: true } });
      g.add(new THREE.Mesh(geo, mat));
    }
    if (this.lp.length) this.kit.lights(this.lp, this.lc, this.lb, this.ls);
    return g;
  }
}

const store = new WeakMap();
export function parts(kit) {
  if (!store.has(kit)) store.set(kit, new Parts(kit));
  return store.get(kit);
}
export function flushParts(kit) {
  const p = store.get(kit);
  if (!p) return null;
  store.delete(kit);
  return p.flush();
}

// ---------- small vector and footprint helpers ----------
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dist = (a, b) => len(sub(a, b));
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
// distance along a-b of p's projection (for roof uvs)
const proj = (a, b, p) => { const d = sub(b, a), l = len(d) || 1; return ((p[0] - a[0]) * d[0] + (p[2] - a[2]) * d[2]) / l; };

// arc of a circle as [[x, z], ...]: centre, radius, start and end angle (radians, measured from +x toward +z)
export function arc(cx, cz, r, a0, a1, n) {
  const out = [];
  for (let k = 0; k <= n; k++) { const a = a0 + ((a1 - a0) * k) / n; out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  return out;
}

// rectangle corners [[x, z] x4] turned by rot
export function rectPts(cx, cz, hx, hz, rot = 0) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([u, w]) => [cx + u * c - w * s, cz + u * s + w * c]);
}

// polygon [[x, z], ...] pulled in by d along each corner's bisector (fine for convex-ish outlines)
export function insetPoly(pts, d) {
  const n = pts.length;
  let area = 0;
  for (let i = 0; i < n; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % n]; area += x0 * z1 - x1 * z0; }
  const sgn = area > 0 ? 1 : -1;
  return pts.map((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const e0 = [p[0] - a[0], p[1] - a[1]], e1 = [b[0] - p[0], b[1] - p[1]];
    const l0 = Math.hypot(...e0) || 1, l1 = Math.hypot(...e1) || 1;
    // inward normals of the two edges
    const n0 = [(-e0[1] / l0) * sgn, (e0[0] / l0) * sgn], n1 = [(-e1[1] / l1) * sgn, (e1[0] / l1) * sgn];
    const bx = n0[0] + n1[0], bz = n0[1] + n1[1], bl = Math.hypot(bx, bz) || 1;
    const cosh = (bx / bl) * n0[0] + (bz / bl) * n0[1];
    const k = d / Math.max(0.35, cosh);
    return [p[0] + (bx / bl) * k, p[1] + (bz / bl) * k];
  });
}

// [[x, z], ...] to the Float32Array kit.block wants
export const flat = (pts) => new Float32Array(pts.flat());
