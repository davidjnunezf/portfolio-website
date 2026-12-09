import * as THREE from "three";
import { FOG, NOISE } from "../../shaders";
import { LANES, EXTRA_BALLAST } from "./lanes";
import { Shape, fleet, orient, hide, local, profile, transit, flairModule } from "./common";

/* GO Transit and UP Express trains on the rail corridor through Union Station.
   GO: MP40PH-3C locomotive + Bombardier BiLevel coaches (26 m, octagonal profile, two decks of windows, white with a
   green band) + cab car. GO runs push-pull with the locomotive on the outer end, so the cab car leads into Union.
   UP Express: two-car Nippon Sharyo DMU sets (stainless, dark window band, sage stripe) that terminate at the west end
   of Union and run back out toward Pearson. 1 unit = 5 m.

   The OSM data has Union's platforms as a 3.5 m block, which matches the real tracks sitting a level above the
   concourse, so trains climb short ramps onto that deck. West of Union the lanes bend north around the Rogers Centre
   drum (drawn a little larger than life) and between the Convention Centre's walls. */

// ---------- Union's raised track deck ----------
const DECK_Y = 0.72;
const UNION_S = [[123.3, -20.4], [138.8, -20.0], [148.9, -20.3], [148.9, -18.1], [152.1, -17.7], [152.0, -4.8], [129.5, -4.8], [129.5, -2.1], [123.3, -2.3]];
const DECK_RECTS = [[80.9, 108.7, -20.6, -2.2], [108.7, 123.3, -20.6, -0.6], [129.5, 152.0, -4.8, -2.3]];
const RAMP_W = [[55, -17.9], [58.7, -18.3], [77.5, -19.8], [81, -20.5], [81, -2.3], [70, -3.0], [55, -5.0]];
const RAMP_E = [[152, -18.0], [165.5, -17.2], [165.8, -15.9], [177.3, -15.9], [178, -15.0], [178, -3.6], [152, -3.6]];
const inPoly = (x, z, p) => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, zi] = p[i], [xj, zj] = p[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
};
const rampW = (x) => (DECK_Y * (x - 55)) / 26, rampE = (x) => (DECK_Y * (178 - x)) / 26;
// height of the trackbed under a point of the corridor
function deckY(x, z) {
  for (const [x0, x1, z0, z1] of DECK_RECTS) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return DECK_Y;
  if (x >= 123 && x <= 152.2 && inPoly(x, z, UNION_S)) return DECK_Y;
  if (x >= 55 && x <= 81 && inPoly(x, z, RAMP_W)) return rampW(x);
  if (x >= 152 && x <= 178 && inPoly(x, z, RAMP_E)) return rampE(x);
  return 0;
}
// every lane stays inside the deck and ramps between x 55 and 178, so its height only depends on x
const laneDeck = (x) => (x < 55 || x > 178 ? 0 : x < 81 ? rampW(x) : x <= 152 ? DECK_Y : rampE(x));
const ballastY = (d) => Math.max(0.062, d + 0.015); // just above the roads at level crossings
const RAIL = 0.02; // rail head above the ballast

// ---------- trackbed: ballast with sleepers and two rails, drawn along every mapped track ----------
const TRACK_VERT = /* glsl */ `
attribute vec2 aR; varying vec2 vR; varying vec3 vWorld;
void main(){ vR = aR; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const TRACK_FRAG = /* glsl */ `
uniform float uSnow; uniform float uWet;
varying vec2 vR; varying vec3 vWorld;
${NOISE}${FOG}
void main(){
  float a = abs(vR.x);
  vec3 col = vec3(0.05, 0.046, 0.047) * (0.75 + 0.5 * vnoise(vWorld.xz * 2.7));
  float fs = fwidth(vR.y) / 0.13;
  float tie = smoothstep(0.2, 0.28, abs(fract(vR.y / 0.13) - 0.5)) * step(a, 0.8);
  col = mix(col, vec3(0.08, 0.068, 0.06), mix(tie, 0.35 * step(a, 0.8), smoothstep(0.3, 0.8, fs)));
  float fw = max(fwidth(vR.x), 1e-4), d = abs(a - 0.46);
  float rail = (1.0 - smoothstep(0.05, 0.05 + fw * 1.5, d)) * clamp(0.12 / fw, 0.3, 1.0);
  col = mix(col, vec3(0.34, 0.31, 0.31) * (1.0 + uWet * 0.6), rail);
  col = mix(col, vec3(0.42, 0.44, 0.5) * (0.85 + 0.15 * vnoise(vWorld.xz)), uSnow * (1.0 - rail) * 0.85);
  col *= 1.0 - 0.4 * smoothstep(0.8, 1.0, a);
  gl_FragColor = vec4(fogged(col, vWorld), 1.0);
}`;

function trackbed(kit) {
  const P = [], R = [], I = [], W = 0.31;
  const ribbon = (pts, lift) => {
    // resample so heights follow the deck and ramps
    const q = [];
    for (let k = 0; k < pts.length - 2; k += 2) {
      const x0 = pts[k], z0 = pts[k + 1], x1 = pts[k + 2], z1 = pts[k + 3];
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 2));
      for (let j = 0; j < n; j++) q.push(x0 + ((x1 - x0) * j) / n, z0 + ((z1 - z0) * j) / n);
    }
    q.push(pts[pts.length - 2], pts[pts.length - 1]);
    const n = q.length / 2, base = P.length / 3;
    let s = 0;
    for (let k = 0; k < n; k++) {
      const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1);
      let tx = q[b * 2] - q[a * 2], tz = q[b * 2 + 1] - q[a * 2 + 1];
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl; tz /= tl;
      const x = q[k * 2], z = q[k * 2 + 1], y = ballastY(deckY(x, z)) + lift;
      if (k) s += Math.hypot(x - q[k * 2 - 2], z - q[k * 2 - 1]);
      P.push(x - tz * W, y, z + tx * W, x + tz * W, y, z - tx * W);
      R.push(-1, s, 1, s);
      if (k) { const i = base + (k - 1) * 2; I.push(i, i + 2, i + 1, i + 1, i + 2, i + 3); }
    }
  };
  for (const r of kit.rails) if (r.length >= 4) ribbon(r, 0);
  for (const r of EXTRA_BALLAST) if (r.length >= 4) ribbon(r, 0.003);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("aR", new THREE.Float32BufferAttribute(R, 2));
  g.setIndex(I);
  g.computeBoundingSphere();
  return new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: TRACK_VERT, fragmentShader: TRACK_FRAG, uniforms: kit.shared, extensions: { derivatives: true } }));
}

// The deck under Union's glass atrium (the OSM data leaves a hole there), the ramps, and the platform lights.
function station(kit, T) {
  const S = T.statics;
  const CONC = [0.075, 0.075, 0.085], TOP = [0.055, 0.055, 0.06], GLOW = [0.95, 0.66, 0.38, 1];
  S.box(108.7, 0, -20.6, 123.3, DECK_Y, -0.6, { top: TOP, side: [0.04, 0.045, 0.055] });
  S.box(108.9, 0.12, -0.62, 123.1, 0.55, -0.58, GLOW); // the lit York concourse seen from the south
  S.box(129.5, 0, -4.8, 152.0, DECK_Y, -2.3, { top: TOP, side: CONC });
  for (const [poly, f] of [[RAMP_W, rampW], [RAMP_E, rampE]]) {
    const contour = poly.map(([x, z]) => new THREE.Vector2(x, z));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, [])) {
      const v = (i) => [poly[i][0], f(poly[i][0]), poly[i][1]];
      S.tri(v(a), v(b), v(c), TOP, [poly[a][0], -1, poly[a][1]]);
    }
    for (let i = 0; i < poly.length; i++) {
      const [xa, za] = poly[i], [xb, zb] = poly[(i + 1) % poly.length];
      if (Math.max(f(xa), f(xb)) < 0.01) continue;
      S.quad([xa, 0, za], [xb, 0, zb], [xb, f(xb), zb], [xa, f(xa), za], CONC);
    }
  }
  // low platforms between the tracks with yellow edge lines and lamp posts (the shed roof is left off so the trains show)
  const PLAT = [0.1, 0.1, 0.11], EDGE = [0.5, 0.4, 0.06], POST = [0.07, 0.075, 0.085];
  const plats = [-17.85, -16.25, -14.8, -13.25, -11.6, -10.05, -8.5, -6.9, -5.25], xs = [];
  for (let x = 86; x <= 148; x += 6.5) xs.push(x);
  for (const z of plats) {
    S.box(82, DECK_Y, z - 0.33, 151, DECK_Y + 0.2, z + 0.33, { top: PLAT, side: [0.07, 0.07, 0.08] });
    for (const e of [-0.3, 0.27]) S.box(82, DECK_Y + 0.2, z + e, 151, DECK_Y + 0.205, z + e + 0.03, EDGE);
    for (const x of xs) S.box(x - 0.03, DECK_Y + 0.2, z - 0.03, x + 0.03, DECK_Y + 0.85, z + 0.03, POST);
  }
  let k = T.lights.add(plats.length * xs.length, { col: [1.0, 0.9, 0.7], size: 3 });
  for (const z of plats) for (const x of xs) T.lights.pos(k++, x, DECK_Y + 0.88, z);
}

// ---------- rolling stock (local +x is the front; units are map units) ----------
const WHITE = [0.5, 0.52, 0.54], GREEN = [0.03, 0.3, 0.13], ROOF = [0.4, 0.41, 0.43], DARK = [0.035, 0.035, 0.04];
const BLACK = [0.015, 0.015, 0.018], GLASS = [0.03, 0.04, 0.05], LIT = [1.22, 1.14, 0.9, 1];
const STEEL = [0.4, 0.41, 0.43], CHAR = [0.07, 0.075, 0.08], SAGE = [0.24, 0.4, 0.24], LIT_UP = [1.0, 1.06, 1.12, 1];
const COACH = 5.15, LOCO = 4.3, UPCAR = 5.2, GAP = 0.1;

// BiLevel coach: octagonal profile, vertical lower sides, upper deck windows on the sloped upper sides.
function goCoach(cab) {
  const s = new Shape(), h = COACH / 2;
  const prof = [[0.25, 0.11], [0.305, 0.17], [0.305, 0.26], [0.305, 0.58], [0.25, 0.86], [0.15, 0.965], [-0.15, 0.965], [-0.25, 0.86], [-0.305, 0.58], [-0.305, 0.26], [-0.305, 0.17], [-0.25, 0.11]];
  const ec = [GREEN, GREEN, WHITE, WHITE, ROOF, ROOF, ROOF, WHITE, WHITE, GREEN, GREEN, DARK];
  s.prism(prof, -h, cab ? h - 0.02 : h, (i) => ec[i], DARK);
  for (const x of [-1.95, 1.95]) s.box(x - 0.42, 0, -0.26, x + 0.42, 0.12, 0.26, BLACK);
  for (let k = 0; k < 9; k++) {
    const x = -1.92 + k * 0.48;
    s.panels(x - 0.17, x + 0.17, 0.3, 0.309, 0.48, 0.309, LIT);
    s.panels(x - 0.17, x + 0.17, 0.62, 0.301, 0.8, 0.266, LIT);
  }
  for (const x of [-2.32, 2.32]) s.panels(x - 0.11, x + 0.11, 0.17, 0.309, 0.5, 0.309, CHAR); // doors at the ends
  if (cab) {
    // the cab end: a green nose under a raked windscreen on the upper deck
    s.side([[h - 0.02, 0.11], [h + 0.14, 0.11], [h + 0.14, 0.52], [h + 0.02, 0.9], [h - 0.02, 0.94]], -0.29, 0.29,
      (i) => [BLACK, GREEN, GLASS, ROOF, null][i], WHITE);
    s.panels(h - 0.01, h + 0.1, 0.55, 0.292, 0.75, 0.292, GLASS);
  }
  return s;
}

// MP40PH-3C: hood unit with a wide-nose cab at the front, walkways, green lower body and white upper body.
function goLoco() {
  const s = new Shape();
  s.box(-2.15, 0.13, -0.32, 2.15, 0.24, 0.32, DARK);
  for (const x of [-1.42, 1.42]) s.box(x - 0.5, 0, -0.27, x + 0.5, 0.15, 0.27, BLACK);
  s.box(-0.85, 0.05, -0.23, 0.85, 0.13, 0.23, DARK);
  s.box(-2.08, 0.24, -0.25, 1.18, 0.52, 0.25, GREEN);
  s.box(-2.08, 0.52, -0.25, 1.18, 0.86, 0.25, { side: WHITE, top: ROOF });
  s.box(-1.95, 0.86, -0.17, -0.6, 0.9, 0.17, DARK); // radiator fans
  s.box(1.18, 0.24, -0.31, 1.84, 0.56, 0.31, GREEN);
  s.box(1.18, 0.56, -0.31, 1.84, 0.95, 0.31, { side: WHITE, top: ROOF });
  s.panels(1.3, 1.74, 0.68, 0.313, 0.87, 0.313, GLASS);
  s.box(1.84, 0.24, -0.27, 2.12, 0.6, 0.27, { side: GREEN, top: WHITE });
  s.box(1.841, 0.67, -0.27, 1.845, 0.88, -0.03, GLASS);
  s.box(1.841, 0.67, 0.03, 1.845, 0.88, 0.27, GLASS);
  return s;
}

// UP Express DMU car with a cab nose at +x.
function upCar() {
  const s = new Shape(), x0 = -UPCAR / 2, x1 = UPCAR / 2 - 0.42;
  const prof = [[0.27, 0.1], [0.31, 0.17], [0.31, 0.66], [0.25, 0.8], [0.15, 0.86], [-0.15, 0.86], [-0.25, 0.8], [-0.31, 0.66], [-0.31, 0.17], [-0.27, 0.1]];
  const ec = [CHAR, STEEL, ROOF, ROOF, ROOF, ROOF, ROOF, STEEL, CHAR, DARK];
  s.prism(prof, x0, x1, (i) => ec[i], CHAR);
  for (const x of [-1.85, 1.6]) s.box(x - 0.4, 0, -0.25, x + 0.4, 0.12, 0.25, BLACK);
  s.panels(x0 + 0.15, x1 - 0.05, 0.37, 0.312, 0.62, 0.312, CHAR);
  s.panels(x0 + 0.15, x1 - 0.05, 0.27, 0.312, 0.32, 0.312, SAGE);
  for (let k = 0; k < 7; k++) { const x = x0 + 0.62 + k * 0.6; s.panels(x - 0.22, x + 0.22, 0.4, 0.315, 0.59, 0.315, LIT_UP); }
  s.side([[x1, 0.1], [x1 + 0.4, 0.12], [x1 + 0.42, 0.4], [x1 + 0.12, 0.8], [x1, 0.86]], -0.3, 0.3,
    (i) => [BLACK, CHAR, GLASS, ROOF, null][i], STEEL);
  s.panels(x1 + 0.05, x1 + 0.28, 0.45, 0.302, 0.66, 0.302, GLASS);
  return s;
}

// ---------- trains ----------
const V_GO = 5.5, V_UP = 6.5; // cruise speeds: about 100 km/h and 115 km/h, slowed for the city
function sAtX(path, X) {
  const p = path.p, n = p.length / 2;
  if (X <= p[0]) return 0;
  for (let k = 1; k < n; k++) if (p[k * 2] >= X) return path.cum[k - 1] + ((X - p[k * 2 - 2]) / (p[k * 2] - p[k * 2 - 2])) * (path.cum[k] - path.cum[k - 1]);
  return path.len;
}

function buildTrains(kit) {
  const T = transit(kit), group = new THREE.Group();
  const coaches = kit.mobile ? 7 : 9;
  // kind: through east / through west / in from the east and back / in from the west and back
  const DEFS = [
    { lane: "E1", run: "east", stopX: 150, dwell: 18, at: ["cruise1", 30] },
    { lane: "E2", run: "east", stopX: 151, dwell: 22, at: ["dwell", 6] },
    { lane: "W1", run: "west", stopX: 83, dwell: 18, at: ["brake", 8] },
    { lane: "W2", run: "eastTurn", stopX: 86, dwell: 26, at: ["out", 30] },
    { lane: "UP", run: "westTurn", stopX: 108, dwell: 24, at: ["dwell", 10], up: true },
  ];
  const trains = [];
  let nCoach = 0, nCab = 0, nLoco = 0, nUp = 0;
  for (const d of DEFS) {
    const path = kit.makePath(new Float32Array(LANES[d.lane]));
    let cars;
    if (d.up) cars = [{ t: "up", flip: false, len: UPCAR }, { t: "up", flip: true, len: UPCAR }];
    else {
      const mid = Array.from({ length: coaches }, () => ({ t: "coach", flip: false, len: COACH }));
      // push-pull: the cab car always leads into Union, the locomotive stays on the outer end
      cars = d.run === "eastTurn"
        ? [{ t: "loco", flip: false, len: LOCO }, ...mid, { t: "cab", flip: true, len: COACH }]
        : [{ t: "cab", flip: false, len: COACH }, ...mid, { t: "loco", flip: true, len: LOCO }];
    }
    let off = 0;
    for (const c of cars) {
      c.off = off + c.len / 2; off += c.len + GAP;
      c.idx = c.t === "coach" ? nCoach++ : c.t === "cab" ? nCab++ : c.t === "loco" ? nLoco++ : nUp++;
    }
    const len = off - GAP, L = path.len, V = d.up ? V_UP : V_GO, brake = d.up ? 55 : 70, acc = d.up ? 60 : 90;
    let prof;
    if (d.run === "east") {
      const st = sAtX(path, d.stopX);
      prof = profile(0, V, [{ to: st - brake, v: V, tag: "cruise1" }, { to: st, v: 0, tag: "brake" }, { wait: d.dwell, tag: "dwell" }, { to: st + acc, v: V, tag: "out" }, { to: L + len, v: V }, { wait: 30 }]);
    } else if (d.run === "west") {
      const st = sAtX(path, d.stopX) + len;
      prof = profile(L + len, V, [{ to: st + brake, v: V, tag: "cruise1" }, { to: st, v: 0, tag: "brake" }, { wait: d.dwell, tag: "dwell" }, { to: st - acc, v: V, tag: "out" }, { to: 0, v: V }, { wait: 40 }]);
    } else if (d.run === "eastTurn") {
      const st = sAtX(path, d.stopX) + len;
      prof = profile(L + len, V, [{ to: st + brake, v: V, tag: "cruise1" }, { to: st, v: 0, tag: "brake" }, { wait: d.dwell, tag: "dwell" }, { to: st + acc, v: V, tag: "out" }, { to: L + len, v: V }, { wait: 35 }]);
    } else {
      const st = sAtX(path, d.stopX);
      prof = profile(0, V, [{ to: st - brake, v: V, tag: "cruise1" }, { to: st, v: 0, tag: "brake" }, { wait: d.dwell, tag: "dwell" }, { to: st - acc, v: V, tag: "out" }, { to: 0, v: V }, { wait: 12 }]);
    }
    const leg = prof.legs.find((g) => g.tag === d.at[0]);
    const lights = T.lights.add(5, { col: [0, 0, 0], size: 7 });
    T.lights.S[lights] = 12;
    const glow = T.lights.add(cars.length, { col: [0, 0, 0], size: 17, mode: 4 }); // each car's windows, as seen from afar
    trains.push({ ...d, path, cars, len, prof, phase: leg.t0 + d.at[1], lights, glow });
  }
  const meshes = {
    coach: fleet(goCoach(false), nCoach), cab: fleet(goCoach(true), nCab), loco: fleet(goLoco(), nLoco), up: fleet(upCar(), nUp),
  };
  const meshList = [meshes.coach, meshes.cab, meshes.loco, meshes.up];
  // a little variety in how brightly each coach is lit
  for (let i = 0; i < nCoach; i++) meshes.coach.setColorAt(i, new THREE.Color().setScalar(0.86 + kit.rand() * 0.2));
  group.add(trackbed(kit), meshes.coach, meshes.cab, meshes.loco, meshes.up);
  station(kit, T);

  const st = { s: 0, v: 0, dir: 1 }, A = { x: 0, z: 0, tx: 1, tz: 0 }, B = { x: 0, z: 0, tx: 1, tz: 0 }, Q = { x: 0, y: 0, z: 0 };
  const yAt = (x) => ballastY(laneDeck(x)) + RAIL;
  // end of the train: point and outward direction (dir +1 east end, -1 west end)
  const end = (tr, s, out) => {
    kit.samplePath(tr.path, Math.min(tr.path.len, Math.max(0, s)), out);
    return out;
  };
  const where = trains.map((tr) => ({ lane: tr.lane, x: 0, z: 0, v: 0 }));
  return {
    group, where,
    update(t) {
      for (let n = 0; n < trains.length; n++) {
        const tr = trains[n];
        tr.prof.at(t + tr.phase, st);
        const sE = st.s, L = tr.path.len;
        kit.samplePath(tr.path, Math.min(L, Math.max(0, sE - tr.len / 2)), A);
        where[n].x = A.x; where[n].z = A.z; where[n].v = st.v;
        for (let ci = 0; ci < tr.cars.length; ci++) {
          const c = tr.cars[ci], m = meshes[c.t], sc = sE - c.off;
          if (sc < 2 || sc > L - 2) { hide(m, c.idx); T.lights.col(tr.glow + ci, 0, 0, 0); continue; }
          const b = c.len * 0.36;
          kit.samplePath(tr.path, Math.min(L, sc + b), A);
          kit.samplePath(tr.path, Math.max(0, sc - b), B);
          const ya = yAt(A.x), yb = yAt(B.x), k = c.flip ? -1 : 1;
          orient(m, c.idx, (A.x + B.x) / 2, (ya + yb) / 2, (A.z + B.z) / 2, (A.x - B.x) * k, (ya - yb) * k, (A.z - B.z) * k);
          T.lights.pos(tr.glow + ci, (A.x + B.x) / 2, (ya + yb) / 2 + 0.55, (A.z + B.z) / 2);
          if (c.t === "loco") T.lights.col(tr.glow + ci, 0, 0, 0);
          else if (tr.up) T.lights.col(tr.glow + ci, 0.72, 0.76, 0.84);
          else T.lights.col(tr.glow + ci, 0.9, 0.8, 0.58);
        }
        // headlights and ditch lights on the leading end, red markers on the trailing end
        const lead = st.dir > 0 ? sE : sE - tr.len, tail = st.dir > 0 ? sE - tr.len : sE;
        const leadOn = lead > 1 && lead < L - 1, tailOn = tail > 1 && tail < L - 1;
        const li = tr.lights, Lp = T.lights;
        end(tr, lead, A);
        const fx = A.tx * st.dir, fz = A.tz * st.dir, ya = yAt(A.x);
        const head = tr.up ? 0.5 : (st.dir > 0) === (tr.run !== "eastTurn") ? 0.86 : 0.56;
        if (leadOn) {
          Lp.at(li, local(Q, A.x, ya, A.z, fx, fz, 0.18, head, 0));
          Lp.at(li + 1, local(Q, A.x, ya, A.z, fx, fz, 0.18, 0.22, -0.2));
          Lp.at(li + 2, local(Q, A.x, ya, A.z, fx, fz, 0.18, 0.22, 0.2));
          Lp.col(li, 2.4, 2.2, 1.8); Lp.col(li + 1, 1.7, 1.6, 1.3); Lp.col(li + 2, 1.7, 1.6, 1.3);
        } else for (let i = 0; i < 3; i++) Lp.col(li + i, 0, 0, 0);
        if (tailOn) {
          end(tr, tail, B);
          const yb = yAt(B.x);
          Lp.at(li + 3, local(Q, B.x, yb, B.z, -fx, -fz, 0.12, 0.3, -0.22));
          Lp.at(li + 4, local(Q, B.x, yb, B.z, -fx, -fz, 0.12, 0.3, 0.22));
          Lp.col(li + 3, 1.7, 0.1, 0.06); Lp.col(li + 4, 1.7, 0.1, 0.06);
        } else { Lp.col(li + 3, 0, 0, 0); Lp.col(li + 4, 0, 0, 0); }
      }
      for (const m of meshList) m.instanceMatrix.needsUpdate = true;
    },
  };
}

export const TRAINS = flairModule("trains", buildTrains);
