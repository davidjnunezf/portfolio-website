import { parts, K, insetPoly } from "./parts";

/* Scotiabank Arena (1999, Brisbin Brook Beynon with HOK), 40 Bay Street. The bowl sits behind the retained Queenston
   limestone facade of the 1941 Art Deco Toronto Postal Delivery Building (Charles B. Dolphin) on Bay Street and
   Lake Shore Boulevard, with the glazed galleria on the north side toward Union Station; the 15-storey office tower
   at the north-east corner and the west atrium stay as OSM draws them. Footprints from OSM; the bowl's height
   (27 m walls under a shallow curved roof rising to about 35 m) is estimated from photos, as OSM gives only 22 m. */

const BOWL = [[116.1, 10.8], [141.2, 8.6], [141.4, 24.1], [119.8, 29.2]];
const WALL = 5.2;
const LIMESTONE = [0.5, 0.46, 0.38];

export const arena = {
  id: "scotiabank-arena",
  name: "Scotiabank Arena",
  clear: [[132.7, 13.4, 1.5], [123.6, 8.6, 1.2], [131.7, 27.1, 1.2], [136.9, 21.3, 1.2]],
  buildings: (kit) => [
    kit.block(kit.poly(BOWL), { top: WALL, style: 3, tint: [0.2, 0.19, 0.2], lit: 0.85 }),
    // the galleria along the north side
    kit.block(kit.poly([[115.8, 9.7], [119.0, 9.0], [131.0, 6.9], [133.4, 7.4], [133.4, 8.85], [116.1, 10.8]]), { top: 3.6, style: 1, tint: [0.3, 0.33, 0.38], lit: 0.8 }),
    // the Postal Delivery Building's limestone fronts on Bay Street and Lake Shore Boulevard
    kit.block(kit.poly([[127.3, 28.7], [127.7, 30.1], [142.3, 25.3], [142.3, 6.3], [141.3, 6.8], [141.3, 25.2], [136.2, 26.8]]), { top: 2.6, style: 9, tint: LIMESTONE, lit: 0.6 }),
    kit.block(kit.poly([[119.8, 29.2], [120.0, 30.1], [127.5, 28.75], [127.3, 28.0]]), { top: 2.6, style: 9, tint: LIMESTONE, lit: 0.6 }),
  ],
  extras: (kit) => {
    const P = parts(kit);
    // a shallow curved roof: three bands stepping in, then a flat crown
    const roof = [0.12, 0.12, 0.135];
    const r1 = insetPoly(BOWL, 1.6), r2 = insetPoly(BOWL, 3.8), r3 = insetPoly(BOWL, 6.4);
    P.loft(BOWL, r1, WALL, WALL + 0.9, K.MATTE, roof);
    P.loft(r1, r2, WALL + 0.9, WALL + 1.55, K.MATTE, roof);
    P.loft(r2, r3, WALL + 1.55, WALL + 1.85, K.MATTE, roof);
    P.cap(r3, WALL + 1.85, K.MATTE, [0.15, 0.15, 0.17]);
    // floodlights along the limestone fronts
    for (let z = 8; z <= 24; z += 2.5) P.light(142.7, 0.12, z, [1.2, 0.85, 0.5], 6);
    for (let k = 0; k < 6; k++) { const f = k / 5; P.light(128 + 14 * f, 0.12, 29.3 - 4.4 * f + 0.6, [1.2, 0.85, 0.5], 6); }
    return null;
  },
};
