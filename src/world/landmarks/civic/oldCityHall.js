import { parts, K } from "./parts";

/* Old City Hall (E. J. Lennox, 1899), 60 Queen Street West. Richardsonian Romanesque in rock-faced sandstone
   (light brown-grey Dorchester stone with reddish-brown Sackville accents), four ranges round a courtyard with
   corner pavilions, steep copper roofs with dormers (replaced the original tile, laid in batten seams), and the
   103.6 m clock tower set off-centre on the Queen Street front so that it closes the view up Bay Street.
   Plan and heights from the OSM building:parts (ranges 47.5 m to the ridge, pavilions 55 m, tower 103.5 m);
   eave heights are estimated from photos. */

const STONE = [0.5, 0.4, 0.33];
const ROOF = [0.17, 0.2, 0.17]; // copper about 15 years old: dark brown going green
const EAVE = 5.4;
const T = { x: 143.05, z: -181.9, hx: 1.1, hz: 1.05, top: 15.2 }; // clock tower shaft

export const oldCityHall = {
  id: "old-city-hall",
  name: "Old City Hall",
  clear: [[145.15, -189.7, 12.6]],
  buildings: (kit) => {
    const B = (x0, x1, z0, z1, top, base = 0, lit = 0.4) => kit.block(kit.rect((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, Math.abs(z1 - z0) / 2), { base, top, style: 9, tint: STONE, lit });
    return [
      B(136.4, 153.9, -186.9, -181.0, EAVE), // Queen Street range
      B(136.4, 153.9, -198.4, -194.5, EAVE), // north range
      B(136.4, 142.1, -194.5, -186.9, EAVE), // west range on Bay Street
      B(148.2, 153.9, -194.5, -186.9, EAVE), // east range
      B(142.1, 148.2, -194.5, -186.9, 0.7, 0, 0.6), // low courtyard infill
      // corner pavilions rise a storey above the eaves
      B(136.3, 139.7, -185.2, -181.0, 6.6), B(150.6, 154.0, -185.2, -181.0, 6.6),
      B(136.3, 139.5, -198.5, -194.6, 6.6), B(150.6, 154.0, -198.5, -194.6, 6.6),
      // the clock tower shaft
      kit.block(kit.rect(T.x, T.z, T.hx, T.hz), { top: T.top, style: 9, tint: STONE, lit: 0.3 }),
    ];
  },
  extras: (kit) => {
    const P = parts(kit);
    // steep copper roofs over the four ranges, pyramids on the pavilions
    P.hip(145.15, -183.95, 8.75, 2.95, EAVE, 3.2, K.COPPER, ROOF);
    P.hip(145.15, -196.45, 8.75, 1.95, EAVE, 2.6, K.COPPER, ROOF);
    P.hip(139.25, -190.7, 2.85, 5.8, EAVE, 3.0, K.COPPER, ROOF);
    P.hip(151.05, -190.7, 2.85, 5.8, EAVE, 3.0, K.COPPER, ROOF);
    for (const [x, z, hx, hz] of [[138.0, -183.1, 1.7, 2.1], [152.3, -183.1, 1.7, 2.1], [137.9, -196.55, 1.6, 1.95], [152.3, -196.55, 1.7, 1.95]]) {
      P.hip(x, z, hx + 0.08, hz + 0.08, 6.6, 4.2, K.COPPER, ROOF, { rx: 0, rz: 0 });
      P.box(x, 10.8, z, 0.04, 0.7, 0.04, K.MATTE, [0.15, 0.15, 0.15]);
    }
    // dormers along the Queen Street roof
    for (let i = 0; i < 6; i++) {
      const x = 140.6 + i * 1.75;
      if (Math.abs(x - T.x) < 1.4) continue;
      P.box(x, EAVE + 0.35, -181.6, 0.22, 0.6, 0.35, K.COPPER, ROOF, { top: false });
      P.hip(x, -181.6, 0.24, 0.37, EAVE + 0.95, 0.35, K.COPPER, ROOF, { rx: 0, rz: 0.1 });
      P.quad([x - 0.12, EAVE + 0.45, -181.24], [x + 0.12, EAVE + 0.45, -181.24], [x + 0.12, EAVE + 0.82, -181.24], [x - 0.12, EAVE + 0.82, -181.24], [[0, 0], [1, 0], [1, 1], [0, 1]], K.GLOW, i % 2 ? [1.0, 0.75, 0.42] : [0.03, 0.03, 0.045]);
    }
    // clock tower: belfry stage with four lit dials, corner bartizans, a tall copper pyramid and a flagpole
    const { x, z, hx, hz, top } = T;
    P.box(x, top - 0.25, z, hx + 0.12, 0.25, hz + 0.12, K.FLOOD, STONE, { vBase: top - 2.5 });
    const R = 0.55, yc = top - 1.25;
    const dial = (pts) => P.quad(pts[0], pts[1], pts[2], pts[3], [[-1, -1], [1, -1], [1, 1], [-1, 1]], K.CLOCK, [1.25, 1.0, 0.7]);
    dial([[x - R, yc - R, z + hz + 0.02], [x + R, yc - R, z + hz + 0.02], [x + R, yc + R, z + hz + 0.02], [x - R, yc + R, z + hz + 0.02]]);
    dial([[x + R, yc - R, z - hz - 0.02], [x - R, yc - R, z - hz - 0.02], [x - R, yc + R, z - hz - 0.02], [x + R, yc + R, z - hz - 0.02]]);
    dial([[x + hx + 0.02, yc - R, z + R], [x + hx + 0.02, yc - R, z - R], [x + hx + 0.02, yc + R, z - R], [x + hx + 0.02, yc + R, z + R]]);
    dial([[x - hx - 0.02, yc - R, z - R], [x - hx - 0.02, yc - R, z + R], [x - hx - 0.02, yc + R, z + R], [x - hx - 0.02, yc + R, z - R]]);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const bx = x + sx * (hx + 0.02), bz = z + sz * (hz + 0.02);
      P.lathe(bx, bz, [[0.26, top - 0.9], [0.26, top + 0.9]], K.FLOOD, STONE, { segs: 10, vOff: top - 2.5 });
      P.lathe(bx, bz, [[0.3, top + 0.9], [0.0, top + 2.0]], K.COPPER, ROOF, { segs: 10 });
    }
    P.hip(x, z, hx + 0.05, hz + 0.05, top, 5.3, K.COPPER, ROOF, { rx: 0, rz: 0 });
    P.box(x, top + 5.3, z, 0.04, 0.9, 0.04, K.MATTE, [0.15, 0.15, 0.15]);
    // floodlights at the foot of the tower and along the Queen Street front
    for (const fx of [137.5, 140.0, 146.5, 149.0, 151.5]) P.light(fx, 0.15, -180.6, [1.25, 0.9, 0.55], 6);
    P.light(x, top + 6.3, z, [1.6, 0.2, 0.12], 9, 0.55);
    return null;
  },
};
