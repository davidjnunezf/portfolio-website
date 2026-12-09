import { parts, K, flat } from "./parts";

/* Toronto City Hall (Viljo Revell, 1965) and Nathan Phillips Square.
   Two curved towers of different heights (east 99.5 m / 27 floors, west 79.4 m / 20 floors) wrap around the
   saucer-shaped council chamber (46 m across, 12 m tall, on a single central column) above a two-storey podium.
   The towers' convex backs are ribbed precast concrete with Botticino marble chips; their inner faces are glass.
   Footprints: the OSM building:parts, refitted as arcs of circles. Podium extent and the square's layout are
   estimated from aerial photos (OSM has no podium outline). */

const S = [116.45, -217.6]; // council chamber centre
const PODIUM = 1.7; // podium roof (8.5 m)
const D = Math.PI / 180;
// each tower lies between two circles: the outer (convex, concrete) and inner (concave, glass) faces
const TOWERS = [
  { co: [116.15, -217.86], ro: 7.78, ci: [118.45, -216.95], ri: 8.25, a0: 143.3 * D, a1: 256.4 * D, top: 15.9 }, // west, 79.5 m
  { co: [116.62, -217.75], ro: 8.34, ci: [113.98, -217.12], ri: 8.92, a0: -85.6 * D, a1: 46.6 * D, top: 19.9 }, // east, 99.5 m
];
const N = 28;

function crescent(t, grow = 0) {
  const outer = [], inner = [];
  for (let k = 0; k <= N; k++) {
    const a = t.a0 + ((t.a1 - t.a0) * k) / N, dx = Math.cos(a), dz = Math.sin(a);
    const ro = t.ro + grow;
    const px = t.co[0] + t.ro * dx - t.ci[0], pz = t.co[1] + t.ro * dz - t.ci[1];
    const pd = px * dx + pz * dz, c = px * px + pz * pz - t.ri * t.ri;
    const depth = pd - Math.sqrt(Math.max(0, pd * pd - c)); // wall thickness along the radius
    outer.push([t.co[0] + ro * dx, t.co[1] + ro * dz]);
    inner.push([t.co[0] + (t.ro - depth) * dx, t.co[1] + (t.ro - depth) * dz]);
  }
  return { outer, inner };
}

// Nathan Phillips Square: the reflecting pool sits on the square's main axis with the TORONTO sign on its north edge
const POOL = { x: 115.5, z: -190.1, hx: 6.25, hz: 3.5 };
const SQUARE = { x0: 100.6, x1: 132.4, z0: -207.6, z1: -175.3 };

export const cityHall = {
  id: "city-hall",
  name: "Toronto City Hall",
  clear: [[116.5, -218, 9.5]],
  buildings: (kit) => {
    const out = [
      // two-storey podium in stainless steel and glass
      kit.block(kit.rect(116.6, -218.3, 11.6, 10.3), { top: PODIUM, style: 3, tint: [0.36, 0.38, 0.42], lit: 0.85 }),
      // hidden core inside the council chamber, so it casts a shadow and the camera can't fly through it
      kit.block(kit.ngon(S[0], S[1], 3.2, 16), { base: 3.0, top: 4.5, style: 4, tint: [0.2, 0.2, 0.22], lit: 0 }),
    ];
    for (const t of TOWERS) {
      const { outer, inner } = crescent(t);
      out.push(kit.block(flat([...outer, ...inner.reverse()]), { base: PODIUM, top: t.top, style: 11, tint: [0.4, 0.43, 0.47], lit: 0.55 }));
    }
    return out;
  },
  extras: (kit) => {
    const P = parts(kit);
    const concrete = [0.37, 0.365, 0.35];
    // ribbed concrete shells over each tower's convex back, wrapping round both ends
    for (const t of TOWERS) {
      const { outer, inner } = crescent(t, 0.05);
      const tan0 = [Math.sin(t.a0), -Math.cos(t.a0)], tan1 = [-Math.sin(t.a1), Math.cos(t.a1)];
      const o0 = outer[0], o1 = outer[N], i0 = inner[0], i1 = inner[N];
      const line = [
        [i0[0] + tan0[0] * 0.05, i0[1] + tan0[1] * 0.05], [o0[0] + tan0[0] * 0.05, o0[1] + tan0[1] * 0.05],
        ...outer.slice(1, N),
        [o1[0] + tan1[0] * 0.05, o1[1] + tan1[1] * 0.05], [i1[0] + tan1[0] * 0.05, i1[1] + tan1[1] * 0.05],
      ];
      P.wall(line, PODIUM, t.top + 0.35, K.RIBS, concrete);
      // a thin cap along the top of the shell
      P.wall(line, t.top + 0.35, t.top + 0.42, K.MATTE, [0.3, 0.3, 0.3]);
    }

    // council chamber: a white bowl on a central column, a glowing ring of glazing between V struts, a shallow dome
    const [cx, cz] = S;
    P.lathe(cx, cz, [[2.15, PODIUM], [2.15, 2.75]], K.MATTE, [0.16, 0.16, 0.17], { segs: 24 });
    P.lathe(cx, cz, [[2.3, 2.62], [3.0, 2.68], [3.6, 2.8], [4.1, 3.0], [4.45, 3.25], [4.68, 3.55], [4.74, 3.72]], K.FLOOD, [0.2, 0.2, 0.21], { segs: 64, vOff: PODIUM });
    P.lathe(cx, cz, [[4.7, 3.72], [4.54, 4.2]], K.BAND, [1.2, 0.86, 0.5], { segs: 92, uR: 23 / (Math.PI * 2), vOff: 3.72, vScale: 1 / 0.48 });
    P.lathe(cx, cz, [[4.56, 4.2], [4.64, 4.25], [4.35, 4.4], [3.7, 4.6], [2.7, 4.78], [1.4, 4.92], [0.0, 4.97]], K.MATTE, [0.33, 0.335, 0.35], { segs: 64 });
    // glazed bridges from the chamber to each tower
    for (const [ax, az, bx, bz] of [[110.5, -219.55, 114.0, -218.1], [119.1, -217.85, 122.8, -219.05]]) {
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, L = Math.hypot(bx - ax, bz - az);
      P.box(mx, 2.6, mz, L / 2, 0.7, 0.3, K.SLATS, [0.9, 0.7, 0.45], { rot: Math.atan2(bz - az, bx - ax), vBase: 2.6, topKind: K.MATTE, topCol: [0.2, 0.2, 0.2] });
    }

    // ---------- Nathan Phillips Square ----------
    const { x0, x1, z0, z1 } = SQUARE;
    P.quad([x0, 0.025, z0], [x1, 0.025, z0], [x1, 0.025, z1], [x0, 0.025, z1], [[0, 0], [x1 - x0, 0], [x1 - x0, z1 - z0], [0, z1 - z0]], K.MATTE, [0.085, 0.08, 0.076]);
    // reflecting pool with a low granite curb
    const { x, z, hx, hz } = POOL;
    P.quad([x - hx, 0.05, z - hz], [x + hx, 0.05, z - hz], [x + hx, 0.05, z + hz], [x - hx, 0.05, z + hz], [[0, 0], [1, 0], [1, 1], [0, 1]], K.WATER, [0.9, 0.75, 0.55]);
    const curb = [0.2, 0.2, 0.21];
    P.box(x, 0, z - hz - 0.15, hx + 0.3, 0.14, 0.15, K.MATTE, curb);
    P.box(x, 0, z + hz + 0.15, hx + 0.3, 0.14, 0.15, K.MATTE, curb);
    P.box(x - hx - 0.15, 0, z, 0.15, 0.14, hz, K.MATTE, curb);
    P.box(x + hx + 0.15, 0, z, 0.15, 0.14, hz, K.MATTE, curb);
    // the three Freedom Arches span the pool north to south (the arch structure is 55.6 m by 30.6 m)
    for (const ax of [x - 5.0, x, x + 5.0]) {
      const pts = [];
      for (let k = 0; k <= 24; k++) {
        const f = k / 24, zz = z - 3.06 + f * 6.12, s = 2 * f - 1;
        pts.push([ax, 2.45 * (1 - s * s), zz]);
      }
      P.sweep(pts, 0.16, 0.22, K.FLOOD, [0.36, 0.36, 0.38], { side: [1, 0, 0] });
      P.light(ax, 0.15, z - 3.2, [0.9, 0.85, 0.75], 5);
      P.light(ax, 0.15, z + 3.2, [0.9, 0.85, 0.75], 5);
    }
    // the raised walkway round the square's west, south and east sides, at podium-roof height
    const deck = [0.2, 0.2, 0.215], DY = 1.32, DT = 0.16, W = 0.6;
    const runs = [
      [x0 + W, z0, x0 + W, z1 - W], // west
      [x0, z1 - W, x1, z1 - W], // south, along Queen Street
      [x1 - W, z1 - W, x1 - W, z0], // east, along Bay Street
    ];
    for (const [ax, az, bx, bz] of runs) {
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, L = Math.hypot(bx - ax, bz - az), rot = Math.atan2(bz - az, bx - ax);
      P.box(mx, DY, mz, L / 2 + W, DT, W, K.MATTE, deck, { rot });
      // a low parapet on the square side, lit from the deck
      const ox = -Math.sin(rot) * W * 0.95, oz = Math.cos(rot) * W * 0.95;
      P.box(mx - ox, DY + DT, mz - oz, L / 2 + W, 0.2, 0.04, K.FLOOD, [0.22, 0.22, 0.23], { rot, vBase: DY + DT });
      P.box(mx + ox, DY + DT, mz + oz, L / 2 + W, 0.2, 0.04, K.MATTE, deck, { rot });
      const n = Math.round(L / 3.2);
      for (let i = 0; i <= n; i++) {
        const f = i / n, px = ax + (bx - ax) * f, pz = az + (bz - az) * f;
        P.box(px, 0, pz, 0.12, DY, 0.12, K.MATTE, [0.14, 0.14, 0.15], { top: false });
        if (i < n) P.light(px + (bx - ax) / n / 2, DY + DT + 0.5, pz + (bz - az) / n / 2, [1.3, 0.95, 0.6], 6);
      }
    }
    // lamp posts round the pool
    for (const [lx, lz] of [[x - hx - 1, z - hz - 1], [x + hx + 1, z - hz - 1], [x - hx - 1, z + hz + 1], [x + hx + 1, z + hz + 1], [x - hx - 1, z], [x + hx + 1, z]]) {
      P.box(lx, 0, lz, 0.04, 0.85, 0.04, K.MATTE, [0.1, 0.1, 0.1], { top: false });
      P.light(lx, 0.9, lz, [1.4, 1.05, 0.65], 8);
    }
    // ceremonial ramp from the square up to the podium roof on the east side
    const rp = [];
    for (let k = 0; k <= 10; k++) { const f = k / 10; rp.push([126.9, 0.12 + (PODIUM - 0.12) * f, -194 - f * 15]); }
    P.sweep(rp, 1.4, 0.18, K.MATTE, deck);
    return null;
  },
};
