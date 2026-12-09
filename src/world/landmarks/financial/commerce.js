import { M, rect } from "./util";
import { CC_NORTH } from "./osm";

/* Commerce Court West, 199 Bay St (I.M. Pei & Partners with Page and Steele, 1972). 57 storeys, 239 m.
   A plain slab in stainless steel and glass with a strong, even vertical grid, standing on a recessed glass lobby
   in Commerce Court's plaza. Footprint from OpenStreetMap, snapped to 1.5 m modules.
   The 1931 Commerce Court North (the old Bank of Commerce tower) stays as OpenStreetMap modelled it, with a warm
   floodlit crown added. */

const MOD = M(1.524);
const CX = 151.7, CZ = -84.72, HW = (24 * MOD) / 2, HD = (45 * MOD) / 2;
const ROOF = M(239), LOBBY = 1.6;
const STEEL = [0.27, 0.28, 0.31];

export const COMMERCE = {
  id: "commerce-court",
  name: "Commerce Court West",
  clear: [[151.7, -84.7, 2]],
  buildings: (kit) => {
    const B = (p, o) => kit.block(kit.poly(p), o);
    return [
      B(rect(CX, CZ, HW - 0.5, HD - 0.5), { base: 0, top: LOBBY, style: 6, tint: [0.12, 0.12, 0.13], lit: 0.95 }),
      B(rect(CX, CZ, HW, HD), { base: LOBBY, top: ROOF - 1.0, style: 6, tint: STEEL, lit: 0.4 }),
      B(rect(CX, CZ, HW, HD), { base: ROOF - 1.0, top: ROOF, style: 6, tint: STEEL, lit: 0.05 }),
    ];
  },
  decor: (D, kit) => {
    D.flat(rect(CX, CZ, HW, HD), LOBBY - 0.01, [0.14, 0.12, 0.1]);
    const col = [0.12, 0.12, 0.13];
    for (let k = 0; k <= 24 && !kit.mobile; k += 6) { const x = CX - HW + k * MOD; D.box(x, 0, CZ - HD + 0.1, 0.1, 0.1, LOBBY, col); D.box(x, 0, CZ + HD - 0.1, 0.1, 0.1, LOBBY, col); }
    for (let k = 5; k < 45 && !kit.mobile; k += 6) { const z = CZ - HD + k * MOD; D.box(CX - HW + 0.1, 0, z, 0.1, 0.1, LOBBY, col); D.box(CX + HW - 0.1, 0, z, 0.1, 0.1, LOBBY, col); }
    // Commerce Court North: its setback crown (OSM tiers at 111, 123, 133 and 145 m) washed in warm light
    const warm = [1.15, 0.78, 0.42];
    for (const [h, p] of CC_NORTH) D.band(p, M(h) - 0.45, M(h) - 0.2, warm, 0.04);
  },
};
