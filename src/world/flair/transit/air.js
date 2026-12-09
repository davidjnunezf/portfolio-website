import * as THREE from "three";
import { Shape, fleet, orient, hide, local, route3, at3, nearestS, profile, transit, flairModule } from "./common";

/* Billy Bishop airport on the west island: Dash 8-400 turboprops land on runway 08 out of the west over the open lake,
   taxi to the apron, turn around and take off east, turning right over the lake before the downtown towers. Plus an
   air ambulance helicopter shuttling between its pad at the airport and a hospital roof near University Avenue.
   Real sizes: the Q400 is 32.8 m long with a 28.4 m span (6.6 x 5.7 units); the helicopter's rotor is 13.8 m.
   The island runway here is shorter than the real 1.2 km, so landings and take-off rolls are brisk. */

const WHITE = [0.58, 0.6, 0.64], BELLY = [0.34, 0.36, 0.4], NAVY = [0.05, 0.07, 0.2], GREY = [0.3, 0.32, 0.36];
const DARK = [0.04, 0.04, 0.05], GLASS = [0.03, 0.04, 0.06], LIT = [1.15, 1.05, 0.82, 1], RED = [0.55, 0.06, 0.05];
const ISLAND_Y = 0.71; // top of the airport island

function dash8() {
  const s = new Shape(), r = 0.27, yc = 0.6;
  const prof = [];
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + Math.PI / 8; prof.push([Math.cos(a) * r, yc + Math.sin(a) * r]); }
  s.prism(prof, -2.4, 2.45, (i) => (prof[i][1] + prof[(i + 1) % 8][1] < 2 * yc - 0.2 ? BELLY : WHITE), null);
  const cone = (x0, tip, col) => {
    for (let i = 0; i < 8; i++) {
      const [za, ya] = prof[i], [zb, yb] = prof[(i + 1) % 8];
      s.tri([x0, ya, za], [x0, yb, zb], tip, col, [x0, yc, 0]);
    }
  };
  cone(2.45, [3.3, yc - 0.06, 0], WHITE);
  cone(-2.4, [-3.35, yc + 0.2, 0], WHITE);
  s.panels(2.42, 2.78, 0.66, 0.235, 0.78, 0.17, GLASS); // cockpit glazing
  for (let k = 0; k < 17; k++) { const x = -1.95 + k * 0.25; s.panels(x - 0.055, x + 0.055, 0.6, 0.273, 0.69, 0.268, LIT); }
  // high wing, tapered, with the engine nacelles hanging under it
  for (const sg of [1, -1]) {
    s.plan([[0.42, 0.2 * sg], [0.24, 2.85 * sg], [-0.06, 2.85 * sg], [-0.18, 0.2 * sg]], 0.86, 0.9, GREY, WHITE);
    s.box(-0.45, 0.6, 0.76 * sg - 0.12, 0.95, 0.88, 0.76 * sg + 0.12, { side: WHITE, bottom: BELLY });
    s.box(0.95, 0.68, 0.76 * sg - 0.05, 1.05, 0.8, 0.76 * sg + 0.05, DARK);
    s.box(0.08, 0, 0.76 * sg - 0.05, 0.22, 0.6, 0.76 * sg + 0.05, DARK); // main gear
  }
  s.box(2.55, 0, -0.04, 2.65, 0.36, 0.04, DARK);
  // T-tail: swept fin with the tailplane on top
  s.side([[-2.25, yc + 0.22], [-3.3, yc + 0.2], [-3.62, 1.7], [-3.12, 1.7]], -0.035, 0.035, () => NAVY, NAVY);
  for (const sg of [1, -1]) s.plan([[-3.05, 0], [-3.2, 1.0 * sg], [-3.48, 1.0 * sg], [-3.66, 0]], 1.66, 1.7, NAVY, NAVY);
  return s;
}

function helicopter() {
  const s = new Shape();
  const prof = [[0.22, 0.24], [0.3, 0.34], [0.3, 0.68], [0.2, 0.84], [-0.2, 0.84], [-0.3, 0.68], [-0.3, 0.34], [-0.22, 0.24]];
  s.prism(prof, -0.55, 0.75, (i) => (i === 0 || i === 6 || i === 7 ? RED : WHITE), WHITE);
  s.panels(-0.55, 0.75, 0.38, 0.303, 0.46, 0.303, RED);
  s.side([[0.75, 0.24], [1.12, 0.32], [1.18, 0.5], [0.95, 0.78], [0.75, 0.84]], -0.27, 0.27, (i) => [RED, WHITE, GLASS, GLASS, null][i], WHITE);
  s.panels(-0.2, 0.55, 0.52, 0.304, 0.66, 0.304, [0.6, 0.62, 0.66, 1]); // cabin lights
  s.box(-0.5, 0.84, -0.18, 0.45, 1.0, 0.18, WHITE);
  s.box(-2.0, 0.58, -0.08, -0.55, 0.78, 0.08, WHITE);
  s.side([[-1.82, 0.7], [-2.12, 0.7], [-2.28, 1.28], [-2.05, 1.28]], -0.025, 0.025, () => RED, RED);
  s.box(-1.82, 0.72, -0.38, -1.66, 0.75, 0.38, WHITE);
  for (const [x, z] of [[0.85, 0], [-0.25, -0.32], [-0.25, 0.32]]) s.box(x - 0.06, 0, z - 0.03, x + 0.06, 0.24, z + 0.03, DARK);
  // rotors: dark blurred discs
  const disc = (cx, cy, cz, rad, vertical) => {
    const n = 14;
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2;
      const p = (a) => (vertical ? [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, cz] : [cx + Math.cos(a) * rad, cy, cz + Math.sin(a) * rad]);
      s.tri([cx, cy, cz], p(a0), p(a1), [0.05, 0.05, 0.06]);
    }
  };
  disc(-2.1, 1.0, 0.06, 0.3, true);
  return s;
}

// The main rotor as its own little mesh so it can turn: four blades, 13.8 m across.
function rotor() {
  const s = new Shape(), B = [0.07, 0.07, 0.08];
  s.box(-1.38, -0.01, -0.035, 1.38, 0.01, 0.035, B);
  s.box(-0.035, -0.01, -1.38, 0.035, 0.01, 1.38, B);
  s.box(-0.12, -0.08, -0.12, 0.12, 0.02, 0.12, B);
  return s;
}

// Chain of route pieces: [[points], smooth?] joined end to end into one polyline, remembering where each piece starts.
function chain(pieces) {
  const pts = [], marks = [];
  for (const [p, smooth] of pieces) {
    const r = route3(p, { smooth, step: smooth ? 1.2 : 1e9 });
    marks.push(pts.length);
    for (let k = pts.length ? 1 : 0; k < r.cum.length; k++) pts.push([r.xyz[k * 3], r.xyz[k * 3 + 1], r.xyz[k * 3 + 2]]);
  }
  const route = route3(pts, { smooth: false });
  route.marks = marks.map((i) => route.cum[Math.max(0, i - 1)]);
  route.marks.push(route.len);
  return route;
}

const g = ISLAND_Y;
const ARRIVAL = [[[-1150, 62, 330], [-850, 44, 215], [-600, 25, 130], [-440, 12.4, 99], [-340, 6.9, 96.2], [-262, 2.9, 96], [-240, 1.75, 96]], true];
const FLARE = [[[-240, 1.75, 96], [-233, 1.06, 96], [-226, 0.76, 96], [-221, g, 96]], true];
const ROLLOUT = [[[-221, g, 96], [-182, g, 96]], false];
const EXIT = [[[-182, g, 96], [-177.5, g, 94.3], [-176.5, g, 91.2], [-179.5, g, 89.2], [-184, g, 89]], true];
const LINEUP = [[[-234, g, 89], [-239, g, 89.8], [-242, g, 92.5], [-240.5, g, 95.3], [-236.5, g, 96]], true];
const ROLL = [[[-236.5, g, 96], [-196, g, 96]], false];
const CLIMB = [[[-196, g, 96], [-185, 1.6, 96], [-165, 4.8, 97], [-135, 11, 104], [-95, 21, 128], [-40, 34, 168], [30, 48, 205], [110, 60, 240], [250, 78, 320], [500, 105, 450], [850, 135, 620], [1150, 160, 780]], true];
// the two aircraft park at different stands on the apron north of the runway
const STANDS = [
  { into: [[[-184, g, 89], [-188, g, 88.2], [-192, g, 85], [-195.5, g, 83.2], [-198, g, 83]], true],
    out: [[[-198, g, 83], [-203, g, 83.3], [-207, g, 85.6], [-210, g, 88.4], [-214, g, 89], [-234, g, 89]], true], phase: 0 },
  { into: [[[-184, g, 89], [-210, g, 89], [-214, g, 88.2], [-218, g, 85], [-221.5, g, 83.2], [-224, g, 83]], true],
    out: [[[-224, g, 83], [-228.5, g, 83.3], [-231.5, g, 85.4], [-233, g, 88.4], [-234, g, 89]], true], phase: 0.5 },
];
const HELIPAD = [-168, 88.5];

function buildAir(kit) {
  const T = transit(kit), S = T.statics;
  const overWater = (x, z) => z > kit.shoreAt(x) + 1 && !kit.ISLANDS.some(([ix, iz, rx, rz]) => ((x - ix) / rx) ** 2 + ((z - iz) / rz) ** 2 < 1);
  const planes = fleet(dash8(), STANDS.length), heli = fleet(helicopter(), 1), blades = fleet(rotor(), 1);
  const group = new THREE.Group().add(planes, heli, blades);

  // the city scatters trees over every island: clear them off the apron, taxiway and helipad north of the runway
  const trees = kit.scene.children.find((o) => o.isInstancedMesh && o.geometry.type === "IcosahedronGeometry" && o.geometry.parameters?.radius === 1.2);
  if (trees) {
    const m = new THREE.Matrix4(), p = new THREE.Vector3();
    for (let i = 0; i < trees.count; i++) {
      trees.getMatrixAt(i, m);
      p.setFromMatrixPosition(m);
      if (p.x > -248 && p.x < -162 && p.z > 74 && p.z < 92) { m.makeScale(0, 0, 0); trees.setMatrixAt(i, m); }
    }
    trees.instanceMatrix.needsUpdate = true;
  }
  // runway surface, taxiway, apron and the helipad (the city already draws the runway edge lights)
  const ASPH = [0.03, 0.03, 0.036], TAXI = [0.035, 0.036, 0.04], PAINT = [0.42, 0.42, 0.44];
  S.box(-242, 0.69, 94.1, -168, 0.715, 97.9, ASPH);
  for (let x = -236; x < -172; x += 4.5) S.box(x, 0.715, 95.94, x + 2.2, 0.72, 96.06, PAINT);
  for (const sx of [-240.5, -170.5]) for (let k = -3; k <= 3; k++) S.box(sx - 0.8, 0.715, 96 + k * 0.42 - 0.1, sx + 0.8, 0.72, 96 + k * 0.42 + 0.1, PAINT);
  S.box(-240, 0.69, 88.4, -178, 0.712, 89.6, TAXI);
  S.box(-228, 0.69, 80.6, -190, 0.711, 86.2, TAXI);
  S.box(HELIPAD[0] - 1.6, 0.69, HELIPAD[1] - 1.6, HELIPAD[0] + 1.6, 0.713, HELIPAD[1] + 1.6, TAXI);
  const [hx0, hz0] = HELIPAD; // the H
  S.box(hx0 - 0.38, 0.713, hz0 - 0.06, hx0 + 0.38, 0.718, hz0 + 0.06, PAINT);
  for (const dx of [-0.44, 0.44]) S.box(hx0 + dx - 0.06, 0.713, hz0 - 0.46, hx0 + dx + 0.06, 0.718, hz0 + 0.46, PAINT);
  // blue taxiway edge lights, apron floodlights, green helipad lights
  let i = T.lights.add(28, { col: [0.25, 0.45, 1.6], size: 3 });
  for (let x = -238; x <= -180; x += 4.5) { T.lights.pos(i++, x, 0.85, 87.9); T.lights.pos(i++, x, 0.85, 90.1); }
  i = T.lights.add(4, { col: [1.3, 1.1, 0.8], size: 7 });
  for (const x of [-226, -214, -202, -190]) T.lights.pos(i++, x, 3.2, 80.2);
  i = T.lights.add(4, { col: [0.25, 1.5, 0.5], size: 3 });
  for (const [dx, dz] of [[-1.6, -1.6], [1.6, -1.6], [1.6, 1.6], [-1.6, 1.6]]) T.lights.pos(i++, HELIPAD[0] + dx, 0.8, HELIPAD[1] + dz);

  // each aircraft: arrive, land, taxi to its stand, turn around, taxi out, take off, climb away to the southeast
  const fleetState = STANDS.map((d, k) => {
    const route = chain([ARRIVAL, FLARE, ROLLOUT, EXIT, d.into, d.out, LINEUP, ROLL, CLIMB]);
    const m = route.marks; // starts of: 0 arrival 1 flare 2 rollout 3 exit 4 into 5 out 6 lineup 7 roll 8 climb, 9 end
    const prof = profile(0, 11.5, [
      { to: m[1], v: 9.5, tag: "final" }, { to: m[2], v: 8.8, tag: "flare" }, { to: m[3], v: 1.6, tag: "rollout" },
      { to: m[5] - 3, v: 1.5, tag: "taxi" }, { to: m[5], v: 0, tag: "taxi" }, { wait: 32, tag: "park" },
      { to: m[5] + 3, v: 1.4, tag: "taxi" }, { to: m[7] - 1, v: 1.4, tag: "taxi" }, { to: m[7], v: 0, tag: "taxi" }, { wait: 5, tag: "hold" },
      { to: m[8], v: 10.5, tag: "roll" }, { to: m[8] + 120, v: 12, tag: "climb" }, { to: m[9], v: 14, tag: "away" },
    ]);
    // verify the departure stays clear of buildings and the tower (it flies over the lake, so this should never trip)
    const q = {};
    for (let s = m[8] + 60; s < m[9]; s += 4) { at3(route, s, q); if (q.y < kit.heightAt(q.x, q.z, 2) + 6) console.warn("transit: departure path too low at", q.x | 0, q.z | 0); }
    // time the first departure so it climbs across the opening shot (the skyline seen from the lake) a few seconds in
    const sHero = nearestS(route, -10, 186), tmp = {};
    let best = 1e9, tau = 0;
    for (let tt = 0; tt < prof.T; tt += 0.25) { prof.at(tt, tmp); const e = Math.abs(tmp.s - sHero); if (e < best) { best = e; tau = tt; } }
    return {
      k, route, prof, phase: tau + d.phase * prof.T,
      lights: T.lights.add(10, { col: [0, 0, 0], size: 5 }),
      glow: T.water.add(1, 1, { col: [1.0, 0.95, 0.85] }),
    };
  });
  for (const p of fleetState) {
    const Lp = T.lights, b = p.lights;
    Lp.M[b + 3] = 2; Lp.M[b + 4] = 2; Lp.M[b + 5] = 3; Lp.M[b + 6] = 3;
    Lp.B[b + 3] = 0.1 + p.k * 0.37; Lp.B[b + 4] = 0.6 + p.k * 0.37; Lp.B[b + 5] = 0.3 + p.k * 0.2; Lp.B[b + 6] = 0.3 + p.k * 0.2;
    Lp.S[b] = Lp.S[b + 1] = 7; Lp.S[b + 2] = 6; Lp.S[b + 3] = Lp.S[b + 4] = 10; Lp.S[b + 5] = Lp.S[b + 6] = 13;
    Lp.S[b + 7] = Lp.S[b + 8] = 14; Lp.S[b + 9] = 9;
  }

  // helicopter: lifts off, climbs over the core above every roof, lands on a hospital roof, waits, comes back
  // the nearest flat roof to the hospitals on University Avenue at College Street (SickKids, Toronto General)
  const roof = (() => {
    let best = null;
    for (let dz = -14; dz <= 14; dz += 2) for (let dx = -14; dx <= 14; dx += 2) {
      const x = 83 + dx, z = -308 + dz, h = kit.heightAt(x, z, 0);
      if (h < 5 || h > 30) continue;
      if ([[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]].some(([ox, oz]) => Math.abs(kit.heightAt(x + ox, z + oz, 0) - h) > 0.05)) continue;
      if (!best || dx * dx + dz * dz < best.d) best = { x, z, y: h, d: dx * dx + dz * dz };
    }
    return best || { x: 83, z: -308, y: kit.heightAt(83, -308, 1) };
  })();
  S.box(roof.x - 1.5, roof.y, roof.z - 1.5, roof.x + 1.5, roof.y + 0.03, roof.z + 1.5, TAXI);
  S.box(roof.x - 0.38, roof.y + 0.03, roof.z - 0.06, roof.x + 0.38, roof.y + 0.04, roof.z + 0.06, PAINT);
  for (const dx of [-0.44, 0.44]) S.box(roof.x + dx - 0.06, roof.y + 0.03, roof.z - 0.46, roof.x + dx + 0.06, roof.y + 0.04, roof.z + 0.46, PAINT);
  i = T.lights.add(4, { col: [0.25, 1.5, 0.5], size: 3 });
  for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]]) T.lights.pos(i++, roof.x + dx, roof.y + 0.1, roof.z + dz);
  const cruise = (() => {
    let h = 0;
    for (let f = 0; f <= 1; f += 0.01) h = Math.max(h, kit.heightAt(-110 + (roof.x - 5 + 110) * f, 20 + (roof.z + 10 - 20) * f, 3));
    return Math.max(62, h + 14);
  })();
  const H = [[HELIPAD[0], g, HELIPAD[1]], [HELIPAD[0], g + 2.5, HELIPAD[1]], [HELIPAD[0] + 2, g + 9, HELIPAD[1] - 4], [-150, 26, 60], [-110, cruise * 0.85, 20],
    [-20, cruise, -120], [roof.x - 28, cruise, roof.z + 51], [roof.x - 7, Math.max(roof.y + 14, cruise * 0.6), roof.z + 14], [roof.x - 0.2, roof.y + 4, roof.z + 1.5], [roof.x, roof.y + 1, roof.z + 0.1], [roof.x, roof.y, roof.z]];
  const hRoute = route3(H, { step: 1 });
  const hL = hRoute.len, hq = {};
  for (let s = 8; s < hL - 14; s += 3) { at3(hRoute, s, hq); if (hq.y < kit.heightAt(hq.x, hq.z, 1) + 3) console.warn("transit: helicopter path too low at", hq.x | 0, hq.z | 0); }
  const hProf = profile(0, 0, [
    { to: 4, v: 1.2 }, { to: 30, v: 6 }, { to: hL - 30, v: 9.5, tag: "cruise" }, { to: hL - 4, v: 1.2 }, { to: hL, v: 0 }, { wait: 28, tag: "roof" },
    { to: hL - 4, v: 1.2 }, { to: hL - 30, v: 6 }, { to: 30, v: 9.5, tag: "cruise" }, { to: 4, v: 1.2 }, { to: 0, v: 0 }, { wait: 55, tag: "pad" },
  ]);
  const hl = T.lights.add(6, { col: [0, 0, 0], size: 5 });
  T.lights.M[hl] = 2; T.lights.B[hl] = 0.2; T.lights.M[hl + 1] = 3; T.lights.B[hl + 1] = 0.55;
  T.lights.col(hl, 2.0, 0.12, 0.08); T.lights.col(hl + 1, 2.0, 2.0, 2.0);
  T.lights.col(hl + 2, 1.8, 0.12, 0.08); T.lights.col(hl + 3, 0.1, 1.6, 0.5); T.lights.col(hl + 4, 1.4, 1.4, 1.35);
  T.lights.S[hl] = 10; T.lights.S[hl + 1] = 12; T.lights.S[hl + 5] = 13;
  const hGlow = T.water.add(1, 1, { col: [1.0, 0.97, 0.9] });

  const st = { s: 0, v: 0, dir: 1 }, P = {}, P2 = {}, Q = { x: 0, y: 0, z: 0 };
  let hx = 1, hz = -1, spin = 0.6; // helicopter heading (kept while it hovers straight up or down) and rotor angle
  const where = [...fleetState.map(() => ({ x: 0, y: 0, z: 0, tag: "" })), { heli: true, x: 0, y: 0, z: 0 }];
  return {
    group, where,
    update(t) {
      const Lp = T.lights;
      for (const p of fleetState) {
        p.prof.at(t + p.phase, st);
        at3(p.route, st.s, P);
        { const w = where[p.k]; w.x = P.x; w.y = P.y; w.z = P.z; w.tag = st.tag; }
        const b = p.lights;
        if (Math.abs(P.x) > 950 || P.z > 640) {
          hide(planes, p.k);
          for (let k = 0; k < 10; k++) Lp.col(b + k, 0, 0, 0);
          T.water.off(p.glow);
          continue;
        }
        // bank into turns: compare the heading now with the heading a little further on
        at3(p.route, st.s + 14, P2);
        const turn = P.tx * P2.tz - P.tz * P2.tx, air = P.y > g + 0.3;
        const roll = air ? Math.max(-0.5, Math.min(0.5, turn * 2.4)) : 0;
        const nose = st.tag === "flare" ? 0.05 : st.tag === "roll" && st.v > 8 ? 0.08 : 0;
        orient(planes, p.k, P.x, P.y, P.z, P.tx, P.ty + nose, P.tz, roll);
        const fx = P.tx, fz = P.tz, y = P.y;
        Lp.at(b, local(Q, P.x, y + 0.88, P.z, fx, fz, 0.1, 0, -2.85)); Lp.col(b, 1.9, 0.12, 0.08); // port: red
        Lp.at(b + 1, local(Q, P.x, y + 0.88, P.z, fx, fz, 0.1, 0, 2.85)); Lp.col(b + 1, 0.1, 1.7, 0.5); // starboard: green
        Lp.at(b + 2, local(Q, P.x, y, P.z, fx, fz, -3.65, 1.72, 0)); Lp.col(b + 2, 1.5, 1.5, 1.45);
        Lp.at(b + 3, local(Q, P.x, y, P.z, fx, fz, 0.2, 0.9, 0)); Lp.col(b + 3, 2.2, 0.15, 0.1); // beacons
        Lp.at(b + 4, local(Q, P.x, y, P.z, fx, fz, -0.6, 0.3, 0)); Lp.col(b + 4, 2.2, 0.15, 0.1);
        Lp.at(b + 5, local(Q, P.x, y + 0.88, P.z, fx, fz, 0.05, 0, -2.9)); Lp.at(b + 6, local(Q, P.x, y + 0.88, P.z, fx, fz, 0.05, 0, 2.9));
        const strobes = air || st.tag === "roll";
        Lp.col(b + 5, strobes ? 2.6 : 0, strobes ? 2.6 : 0, strobes ? 2.6 : 0); Lp.col(b + 6, strobes ? 2.6 : 0, strobes ? 2.6 : 0, strobes ? 2.6 : 0);
        // landing lights below 30 units, taxi light on the ground
        const land = y < 30 && st.tag !== "taxi" && st.tag !== "park" && st.tag !== "hold";
        Lp.at(b + 7, local(Q, P.x, y + 0.5, P.z, fx, fz, 0.6, 0, -0.75)); Lp.at(b + 8, local(Q, P.x, y + 0.5, P.z, fx, fz, 0.6, 0, 0.75));
        Lp.col(b + 7, land ? 2.6 : 0, land ? 2.5 : 0, land ? 2.2 : 0); Lp.col(b + 8, land ? 2.6 : 0, land ? 2.5 : 0, land ? 2.2 : 0);
        const taxi = st.tag === "taxi" || st.tag === "hold" || st.tag === "rollout";
        Lp.at(b + 9, local(Q, P.x, y + 0.32, P.z, fx, fz, 2.62, 0, 0)); Lp.col(b + 9, taxi ? 1.8 : 0, taxi ? 1.75 : 0, taxi ? 1.6 : 0);
        if (land && overWater(P.x, P.z)) T.water.streak(p.glow, P.x, P.z, y, 0.6);
        else T.water.off(p.glow);
      }
      planes.instanceMatrix.needsUpdate = true;

      hProf.at(t + hProf.T * 0.12, st);
      at3(hRoute, st.s, P);
      { const w = where[where.length - 1]; w.x = P.x; w.y = P.y; w.z = P.z; }
      const hd = Math.hypot(P.tx, P.tz);
      if (hd > 0.3) { hx = P.tx * st.dir; hz = P.tz * st.dir; }
      const sp = Math.abs(st.v), hov = Math.sin(t * 1.7) * 0.03 * (sp < 0.5 && P.y > g + 0.5 ? 1 : 0);
      const pitch = -Math.min(0.12, sp * 0.012);
      let turn = 0;
      if (sp > 1) { at3(hRoute, st.s + 12 * st.dir, P2); turn = (P.tx * P2.tz - P.tz * P2.tx) * st.dir; }
      orient(heli, 0, P.x, P.y + hov, P.z, hx, pitch, hz, Math.max(-0.3, Math.min(0.3, turn * 2)));
      heli.instanceMatrix.needsUpdate = true;
      // rotor turns whenever it is off its home pad (it idles on the hospital roof), still once parked at the airport
      const parked = P.y < g + 0.05 && P.x < -150;
      if (!parked) spin = t * 9.0;
      orient(blades, 0, P.x + hx * 0.02, P.y + hov + 1.07, P.z + hz * 0.02, Math.cos(spin), 0, Math.sin(spin));
      blades.instanceMatrix.needsUpdate = true;
      const y = P.y + hov, flying = P.y > g + 0.2 && Math.abs(P.y - roof.y) > 0.2;
      Lp.at(hl, local(Q, P.x, y, P.z, hx, hz, 0, 1.02, 0));
      Lp.at(hl + 1, local(Q, P.x, y, P.z, hx, hz, -2.2, 1.3, 0));
      Lp.at(hl + 2, local(Q, P.x, y, P.z, hx, hz, 0.1, 0.5, -0.32));
      Lp.at(hl + 3, local(Q, P.x, y, P.z, hx, hz, 0.1, 0.5, 0.32));
      Lp.at(hl + 4, local(Q, P.x, y, P.z, hx, hz, -2.0, 0.72, 0));
      Lp.at(hl + 5, local(Q, P.x, y, P.z, hx, hz, 1.05, 0.2, 0));
      const search = flying && (P.y < g + 25 || P.y < roof.y + 15);
      Lp.col(hl + 1, flying ? 2 : 0, flying ? 2 : 0, flying ? 2 : 0);
      Lp.col(hl + 5, search ? 2.8 : 0, search ? 2.7 : 0, search ? 2.5 : 0);
      if (search && overWater(P.x, P.z)) T.water.streak(hGlow, P.x, P.z, P.y, 0.5); else T.water.off(hGlow);
    },
  };
}

export const AIR = flairModule("air", buildAir);
