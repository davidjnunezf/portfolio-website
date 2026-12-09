import * as THREE from "three";
import { Shape, fleet, orient, local, route3, at3, nearestS, profile, transit, flairModule } from "./common";

/* Small craft on the harbour and the lake: a few sailboats with their sails up, moving slowly on long loops and
   heeling with the breeze, and yellow water taxis running between Harbourfront and the islands.
   Night lights follow the collision rules: white masthead or all-round light, red to port, green to starboard. */

const WHITE = [0.5, 0.52, 0.54], NAVY = [0.04, 0.05, 0.09], DECK = [0.2, 0.18, 0.16], SAIL = [0.62, 0.61, 0.58];
const MAST = [0.16, 0.16, 0.18], YELLOW = [0.78, 0.56, 0.05], CANOPY = [0.5, 0.5, 0.52], DARK = [0.04, 0.04, 0.045];
const WARM = [1.2, 0.85, 0.5, 1];

// A 12 m sloop: white hull with a dark sheer stripe, small coachroof, 17 m mast, mainsail and jib.
function sailboat() {
  const s = new Shape();
  const plan = [[1.25, 0], [0.75, 0.21], [-0.95, 0.21], [-1.15, 0.13], [-1.15, -0.13], [-0.95, -0.21], [0.75, -0.21]];
  s.plan(plan.map(([x, z]) => [x * 0.95, z * 0.9]), -0.34, -0.12, NAVY);
  s.plan(plan, -0.12, 0.08, WHITE);
  s.plan(plan, 0.08, 0.12, NAVY, DECK);
  s.box(-0.55, 0.12, -0.13, 0.2, 0.28, 0.13, { side: WHITE, top: WHITE });
  s.panels(-0.45, 0.1, 0.17, 0.132, 0.23, 0.132, WARM);
  s.box(0.2, 0.12, -0.025, 0.25, 3.45, 0.025, MAST);
  s.box(-1.0, 0.52, -0.015, 0.22, 0.56, 0.015, MAST);
  // sails: triangles in the centre plane, eased a little off the centreline
  s.tri([0.2, 0.58, 0.02], [0.2, 3.3, 0.02], [-0.98, 0.6, 0.16], SAIL);
  s.tri([0.27, 3.05, 0.0], [1.2, 0.16, 0.0], [0.32, 0.4, 0.14], [SAIL[0] * 0.92, SAIL[1] * 0.92, SAIL[2] * 0.92]);
  return s;
}

// A harbour water taxi: about 8.5 m, yellow hull, white canopy on posts over open benches.
function waterTaxi() {
  const s = new Shape();
  const plan = [[0.88, 0], [0.5, 0.26], [-0.8, 0.26], [-0.86, 0.2], [-0.86, -0.2], [-0.8, -0.26], [0.5, -0.26]];
  s.plan(plan.map(([x, z]) => [x * 0.95, z * 0.9]), -0.34, -0.14, DARK);
  s.plan(plan, -0.14, 0.12, YELLOW, DECK);
  s.box(-0.65, 0.12, -0.2, 0.25, 0.22, 0.2, DARK);
  for (const [x, z] of [[-0.62, -0.21], [-0.62, 0.21], [0.22, -0.21], [0.22, 0.21]]) s.box(x - 0.02, 0.12, z - 0.02, x + 0.02, 0.46, z + 0.02, MAST);
  s.box(-0.7, 0.46, -0.25, 0.3, 0.5, 0.25, CANOPY);
  s.box(0.25, 0.12, -0.21, 0.27, 0.36, 0.21, [0.06, 0.08, 0.1]); // windscreen
  s.box(-0.02, 0.5, -0.015, 0.02, 0.72, 0.015, MAST);
  return s;
}

// Sailboats sail slow loops in open water: south of the islands (seen from the hero shot), the Outer Harbour, the west lake.
const SAILS = [
  { pts: [[60, 228], [150, 214], [210, 228], [150, 246], [80, 246]], v: 0.75, phase: 0.1 },
  { pts: [[-40, 232], [20, 240], [-20, 262], [-90, 255], [-110, 236]], v: 0.7, phase: 0.55 },
  { pts: [[270, 150], [320, 128], [345, 160], [300, 190]], v: 0.65, phase: 0.3 },
  { pts: [[120, 262], [200, 270], [250, 300], [150, 300]], v: 0.8, phase: 0.8 },
  { pts: [[-300, 150], [-260, 175], [-300, 205], [-340, 175]], v: 0.6, phase: 0.45 },
];
// Water taxis to the islands, kept clear of the ferry lanes: Bathurst Quay to Hanlan's Point in the west, and from the
// east bayfront over to Ward's Island.
const TAXIS = [
  { pts: [[-112, 78.5], [-118, 92], [-135, 130], [-150, 161.5], [-158, 150], [-146, 118], [-125, 86]], dock: 3, v: 2.6, phase: 0.2 },
  { pts: [[250, 101.5], [256, 115], [251, 135], [245, 146.5], [237, 138], [239, 118]], dock: 3, v: 2.4, phase: 0.65 },
];

function buildBoats(kit) {
  const T = transit(kit);
  const sails = kit.mobile ? SAILS.slice(0, 3) : SAILS;
  const sMesh = fleet(sailboat(), sails.length), tMesh = fleet(waterTaxi(), TAXIS.length);
  const S = T.statics, WOOD = [0.09, 0.075, 0.06];
  const boats = [];
  sails.forEach((d, i) => {
    const route = route3(d.pts.map(([x, z]) => [x, 0, z]), { closed: true, step: 1 });
    const prof = profile(0, d.v, [{ to: route.len, v: d.v }]);
    boats.push({ mesh: sMesh, i, route, prof, phase: d.phase * prof.T, sail: true, seed: i * 2.3, size: 1.35,
      lights: T.lights.add(4, { col: [0, 0, 0], size: 4 }), wake: T.water.add(0, 1, { col: [0.24, 0.27, 0.3] }), glow: T.water.add(1, 1, { col: [1.0, 0.95, 0.85] }) });
  });
  TAXIS.forEach((d, i) => {
    const route = route3(d.pts.map(([x, z]) => [x, 0, z]), { closed: true, step: 0.8 });
    const p = d.pts[d.dock], sd = nearestS(route, p[0], p[1]), L = route.len, V = d.v;
    const prof = profile(0, 0, [{ to: 6, v: V }, { to: sd - 7, v: V }, { to: sd, v: 0 }, { wait: 9 }, { to: sd + 6, v: V }, { to: L - 7, v: V }, { to: L, v: 0 }, { wait: 12 }]);
    // small floating docks at both ends
    for (const s of [0, sd]) {
      const q = at3(route, s, {});
      S.obox(q.x - q.tz * 0.65, q.z + q.tx * 0.65, q.tx, q.tz, 1.1, 0.25, -0.35, 0.18, WOOD);
      S.obox(q.x + q.tz * 0.65, q.z - q.tx * 0.65, q.tx, q.tz, 1.1, 0.25, -0.35, 0.18, WOOD);
    }
    boats.push({ mesh: tMesh, i, route, prof, phase: d.phase * prof.T, sail: false, seed: 9 + i * 3.1, size: 1,
      lights: T.lights.add(4, { col: [0, 0, 0], size: 4 }), wake: T.water.add(0, 1, { col: [0.3, 0.34, 0.38] }), glow: T.water.add(1, 1, { col: [1.0, 0.8, 0.5] }) });
  });
  for (const b of boats) {
    T.lights.S[b.lights] = 8; T.lights.S[b.lights + 1] = T.lights.S[b.lights + 2] = 5.5;
    T.lights.col(b.lights, 1.7, 1.7, 1.6);
    T.lights.col(b.lights + 1, 1.8, 0.12, 0.08);
    T.lights.col(b.lights + 2, 0.1, 1.6, 0.5);
    if (b.sail) T.lights.col(b.lights + 3, 0.9, 0.62, 0.36); else T.lights.col(b.lights + 3, 1.3, 0.95, 0.55);
  }

  const st = { s: 0, v: 0, dir: 1 }, P = {}, Q = { x: 0, y: 0, z: 0 };
  const where = boats.map((b) => ({ sail: b.sail, x: 0, z: 0 }));
  return {
    group: new THREE.Group().add(sMesh, tMesh), where,
    update(t) {
      const Lp = T.lights;
      for (let n = 0; n < boats.length; n++) {
        const b = boats[n];
        b.prof.at(t + b.phase, st);
        at3(b.route, ((st.s % b.route.len) + b.route.len) % b.route.len, P);
        where[n].x = P.x; where[n].z = P.z; where[n].tx = P.tx; where[n].tz = P.tz;
        const sp = Math.abs(st.v), k = b.size;
        const bob = Math.sin(t * 1.1 + b.seed) * 0.03, pitch = Math.sin(t * 0.9 + b.seed) * 0.02;
        // sailboats heel away from a southwesterly breeze; taxis just rock
        const heel = b.sail ? (P.tx * 0.6 - P.tz * 0.8 > 0 ? 0.16 : -0.16) + Math.sin(t * 0.7 + b.seed) * 0.03 : Math.sin(t * 1.3 + b.seed) * 0.02;
        orient(b.mesh, b.i, P.x, bob, P.z, P.tx, pitch, P.tz, heel, k);
        const top = b.sail ? 3.5 * k : 0.75;
        Lp.at(b.lights, local(Q, P.x, bob, P.z, P.tx, P.tz, b.sail ? 0.25 * k : 0, top, 0));
        Lp.at(b.lights + 1, local(Q, P.x, bob, P.z, P.tx, P.tz, 0.6 * k, 0.2, -0.2 * k));
        Lp.at(b.lights + 2, local(Q, P.x, bob, P.z, P.tx, P.tz, 0.6 * k, 0.2, 0.2 * k));
        Lp.at(b.lights + 3, local(Q, P.x, bob, P.z, P.tx, P.tz, b.sail ? -0.2 * k : -0.2, b.sail ? 0.26 * k : 0.42, 0));
        if (sp > 0.05) T.water.wake(b.wake, P.x, P.z, P.tx, P.tz, (b.sail ? 1.1 : 0.85) * k, (b.sail ? 6 : 9) + sp * 3, b.sail ? 1.4 : 1.8, b.sail ? 0.45 : Math.min(1, sp / 2) * 0.85);
        else T.water.wake(b.wake, P.x, P.z, P.tx, P.tz, 0.8, 1, 1, 0);
        T.water.streak(b.glow, P.x, P.z, top, b.sail ? 0.45 : 0.5);
      }
      sMesh.instanceMatrix.needsUpdate = true;
      tMesh.instanceMatrix.needsUpdate = true;
    },
  };
}

export const BOATS = flairModule("boats", buildBoats);
