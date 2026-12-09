import * as THREE from "three";
import { Shape, fleet, orient, local, route3, at3, profile, transit, flairModule } from "./common";

/* Toronto Island ferries between the Jack Layton Ferry Terminal (foot of Bay St) and the three island docks.
   Modelled on the Sam McBride / Thomas Rennie: double-ended, 37 m x 10 m (7.4 x 2 units), white with a green rubbing
   strake, an enclosed lower saloon, an open upper deck and a small central wheelhouse. Double-ended boats never turn
   around: they shuttle back and forth along the same line, and only the running lights swap ends.
   The islands here are simplified ellipses, so the docks sit on their north shores. */

const HULL = [0.52, 0.54, 0.56], TRIM = [0.03, 0.2, 0.1], BOOT = [0.035, 0.04, 0.045], DECK = [0.14, 0.14, 0.15];
const RAIL = [0.38, 0.4, 0.42], WARM = [1.3, 0.98, 0.62, 1], BRIDGE = [0.55, 0.75, 0.68, 1], MAST = [0.12, 0.12, 0.13];

function ferry() {
  const s = new Shape();
  const plan = (k) => [[3.7, 0], [3.3, 0.8], [2.55, 1.02], [-2.55, 1.02], [-3.3, 0.8], [-3.7, 0], [-3.3, -0.8], [-2.55, -1.02], [2.55, -1.02], [3.3, -0.8]].map(([x, z]) => [x * k, z * k]);
  s.plan(plan(0.97), -0.34, -0.2, BOOT);
  s.plan(plan(1), -0.2, 0.12, HULL);
  s.plan(plan(1), 0.12, 0.25, TRIM, DECK);
  // lower saloon with a band of lit windows all round
  s.box(-2.5, 0.25, -0.86, 2.5, 0.74, 0.86, HULL);
  for (let k = 0; k < 14; k++) { const x = -2.25 + k * 0.346; s.panels(x - 0.12, x + 0.12, 0.38, 0.865, 0.6, 0.865, WARM); }
  for (const x of [-2.505, 2.505]) for (const z of [-0.5, 0, 0.5]) s.box(x, 0.38, z - 0.17, x, 0.6, z + 0.17, WARM);
  // upper deck: an overhanging slab with a rail round it, then the wheelhouse and its mast
  s.plan(plan(0.93), 0.74, 0.8, HULL, DECK);
  s.plan(plan(0.92), 0.8, 0.95, RAIL);
  s.box(-0.5, 0.8, -0.48, 0.5, 1.22, 0.48, { side: HULL, top: [0.08, 0.08, 0.09] });
  s.panels(-0.42, 0.42, 1.02, 0.485, 1.16, 0.485, BRIDGE);
  for (const x of [-0.505, 0.505]) s.box(x, 1.02, -0.4, x, 1.16, 0.4, BRIDGE);
  s.box(-0.04, 1.22, -0.04, 0.04, 1.95, 0.04, MAST);
  return s;
}

// [slip x at the terminal, island dock (x, z), dwell at each end, where it starts]
const ROUTES = [
  { name: "Centre Island", slip: 161, via: [[152, 134], [112, 150], [80, 160]], dock: [62, 164.6], phase: 0.15 },
  { name: "Ward's Island", slip: 166, via: [[172, 130], [195, 139]], dock: [210, 145.3], phase: 0.62 },
  { name: "Hanlan's Point", slip: 156, via: [[145, 129], [100, 136], [20, 138], [-60, 141], [-110, 147]], dock: [-128, 154.5], phase: 0.4 },
];
const SHORE = 113; // the terminal's sea wall at the foot of Bay St

function buildFerries(kit) {
  const T = transit(kit), n = ROUTES.length;
  const mesh = fleet(ferry(), n);
  const S = T.statics, PIER = [0.07, 0.07, 0.08], WOOD = [0.09, 0.075, 0.06];
  // the terminal's slips: piers between the berths, with lamps
  for (const x of [153.5, 158.5, 163.5, 168.5]) {
    S.box(x - 0.25, -0.35, SHORE - 0.5, x + 0.25, 0.32, SHORE + 8.5, PIER);
    T.lights.add(3, { col: [1.15, 0.92, 0.6], size: 3.5 });
    for (let k = 0; k < 3; k++) T.lights.pos(T.lights.n - 3 + k, x, 0.9, SHORE + 1 + k * 3.5);
  }
  const ferries = ROUTES.map((r, i) => {
    const start = [r.slip, 0, SHORE + 4.2], out = [r.slip, 0, SHORE + 10];
    const pts = [start, out, ...r.via.map(([x, z]) => [x, 0, z]), [r.dock[0], 0, r.dock[1]]];
    const route = route3(pts, { step: 1 });
    const V = 1.3, L = route.len;
    // ease out of the slip, cruise, ease into the dock, wait, and back
    const prof = profile(0, 0, [
      { to: 10, v: V }, { to: L - 14, v: V }, { to: L, v: 0 }, { wait: 14, tag: "island" },
      { to: L - 10, v: V }, { to: 14, v: V }, { to: 0, v: 0 }, { wait: 18, tag: "terminal" },
    ]);
    // a wooden landing where the bow touches the island
    const end = at3(route, L, {});
    S.obox(end.x + end.tx * 4.6, end.z + end.tz * 4.6, end.tx, end.tz, 1.1, 1.4, -0.35, 0.5, WOOD);
    const dl = T.lights.add(2, { col: [1.15, 0.92, 0.6], size: 3.5 });
    T.lights.pos(dl, end.x + end.tx * 4.4 - end.tz * 1.5, 1.2, end.z + end.tz * 4.4 + end.tx * 1.5);
    T.lights.pos(dl + 1, end.x + end.tx * 4.4 + end.tz * 1.5, 1.2, end.z + end.tz * 4.4 - end.tx * 1.5);
    return {
      route, prof, phase: r.phase * prof.T, seed: i * 1.7,
      lights: T.lights.add(8, { col: [0, 0, 0], size: 5 }),
      far: T.lights.add(1, { col: [1.0, 0.78, 0.5], size: 18, mode: 4 }),
      wake: T.water.add(0, 1, { col: [0.34, 0.38, 0.42] }),
      glow: T.water.add(1, 2, { col: [0.9, 0.65, 0.4] }),
    };
  });
  // fixed colours for the deck lamps and masthead (sidelights are set per frame)
  for (const f of ferries) {
    T.lights.S[f.lights] = 9; T.lights.S[f.lights + 1] = T.lights.S[f.lights + 2] = 7;
    T.lights.col(f.lights, 1.8, 1.8, 1.7);
    for (let k = 3; k < 7; k++) T.lights.col(f.lights + k, 1.2, 0.9, 0.55);
    T.water.tint.set([1.0, 0.95, 0.85], (f.glow + 1) * 3);
  }

  const st = { s: 0, v: 0, dir: 1 }, P = {}, Q = { x: 0, y: 0, z: 0 };
  const where = ROUTES.map((r) => ({ name: r.name, x: 0, z: 0, v: 0 }));
  return {
    group: mesh, where,
    update(t) {
      const Lp = T.lights;
      for (let i = 0; i < n; i++) {
        const f = ferries[i];
        f.prof.at(t + f.phase, st);
        at3(f.route, st.s, P);
        where[i].x = P.x; where[i].z = P.z; where[i].v = st.v; where[i].tx = P.tx; where[i].tz = P.tz;
        const bob = Math.sin(t * 0.8 + f.seed) * 0.025, pitch = Math.sin(t * 0.55 + f.seed) * 0.006;
        orient(mesh, i, P.x, bob, P.z, P.tx, pitch, P.tz, Math.sin(t * 0.67 + f.seed * 2) * 0.012);
        // running lights for the direction it is going: masthead, red to port, green to starboard, white astern
        const fx = P.tx * st.dir, fz = P.tz * st.dir;
        Lp.at(f.lights, local(Q, P.x, bob, P.z, fx, fz, 0, 2.0, 0));
        Lp.at(f.lights + 1, local(Q, P.x, bob, P.z, fx, fz, 0.1, 1.12, -0.56));
        Lp.at(f.lights + 2, local(Q, P.x, bob, P.z, fx, fz, 0.1, 1.12, 0.56));
        Lp.col(f.lights + 1, 1.8, 0.12, 0.08); Lp.col(f.lights + 2, 0.1, 1.6, 0.5);
        for (let k = 0; k < 4; k++) Lp.at(f.lights + 3 + k, local(Q, P.x, bob, P.z, fx, fz, k < 2 ? 2.6 : -2.6, 1.05, k % 2 ? 0.75 : -0.75));
        Lp.at(f.lights + 7, local(Q, P.x, bob, P.z, fx, fz, -3.6, 0.9, 0));
        Lp.col(f.lights + 7, 1.4, 1.4, 1.35);
        Lp.pos(f.far, P.x, 0.6 + bob, P.z);
        // wake while under way; glow of the saloon and masthead on the water
        const sp = Math.abs(st.v);
        if (sp > 0.05) T.water.wake(f.wake, P.x, P.z, fx, fz, 3.4, 13 + sp * 6, 3.2 + sp, Math.min(1, sp / 1.1) * 0.9);
        else T.water.wake(f.wake, P.x, P.z, fx, fz, 3.4, 4, 2.6, 0.25); // engines holding it against the dock
        T.water.streak(f.glow, P.x, P.z, 0.5, 0.55);
        T.water.streak(f.glow + 1, P.x + fx * 0.01, P.z + fz * 0.01, 2.0, 0.35);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

export const FERRIES = flairModule("ferries", buildFerries);
