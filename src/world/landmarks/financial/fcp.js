import { M, notched } from "./util";

/* First Canadian Place, 100 King St W (1975, Bregman + Hamann with Edward Durell Stone).
   72 storeys, 298 m to the roof, about 355 m to the antenna tip. A 191 x 181 ft (58 x 55 m) steel tube with
   "inverted" (notched) corners, the same plan as Chicago's Aon Center. Reclad in 2011-12: the faces are
   white fritted glass over the original Carrara marble look, the notched corners bronze glass.
   The OpenStreetMap footprint is a 30 x 22 m stub, so the plan is rebuilt from the published size. */

const CX = 121.7, CZ = -107.2;
const HW = M(58.2) / 2, HD = M(55.2) / 2;
const NOTCH = 0.9; // corner notch, about 4.5 m each way
const RECESS = 0.35; // how far the bronze corner glass sits behind the white faces
const ROOF = M(298.1), TOPFLOOR = M(289.9);
const WHITE = [0.5, 0.52, 0.56], BRONZE = [0.05, 0.038, 0.025];

export const FCP = {
  id: "fcp",
  name: "First Canadian Place",
  clear: [[121.7, -107.0, 2.5]],
  buildings: (kit) => {
    const B = (pts, o) => kit.block(kit.poly(pts), o);
    const plan = notched(CX, CZ, HW, HD, NOTCH);
    const out = [
      // the shaft: white fritted panels with narrow windows
      B(plan, { base: 0, top: TOPFLOOR, style: 7, tint: WHITE, lit: 0.42 }),
      // mechanical crown above the top office floor, ringed with light
      B(plan, { base: TOPFLOOR, top: ROOF, style: 4, tint: [0.42, 0.44, 0.48], lit: 0, crown: 1 }),
    ];
    // bronze glass in each notched corner, set back from the white faces
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const ox = CX + sx * HW, oz = CZ + sz * HD; // the corner of the full square
      const a = [ox - sx * (NOTCH + 0.05), oz - sz * (NOTCH + 0.05)], b = [ox - sx * RECESS, oz - sz * RECESS];
      const pts = [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]];
      out.push(B(pts, { base: 0, top: ROOF - 0.02, style: 6, tint: BRONZE, lit: 0.4 }));
    }
    return out;
  },
  decor: (D) => {
    const plan = notched(CX, CZ, HW, HD, NOTCH);
    // a thin bright line along the parapet so the crown reads from across the lake
    D.band(plan, ROOF - 0.06, ROOF + 0.06, [1.25, 1.3, 1.45], 0.03);
    // rooftop broadcast mast: a braced base, the lattice mast and a whip, to about 355 m
    const dark = [0.06, 0.06, 0.075];
    D.box(CX, ROOF, CZ, 1.6, 1.4, ROOF + 0.9, [0.08, 0.08, 0.095]);
    D.prism(CX, CZ, ROOF + 0.9, ROOF + 5.5, 0.55, 0.3, 4, dark);
    D.prism(CX, CZ, ROOF + 5.5, ROOF + 9.5, 0.3, 0.15, 4, dark);
    D.prism(CX, CZ, ROOF + 9.5, M(355), 0.08, 0.02, 4, dark);
    // aircraft warning beacons
    const red = [2.0, 0.16, 0.1];
    D.light(CX, M(355), CZ, red, 0.15, 16);
    D.light(CX, ROOF + 6, CZ, red, 0.65, 11);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) D.light(CX + sx * (HW - 0.4), ROOF + 0.5, CZ + sz * (HD - 0.4), red, 0.4, 9);
  },
};
