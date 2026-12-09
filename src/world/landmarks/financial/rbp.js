import { M, shrink } from "./util";
import { RBP_NORTH, RBP_SOUTH, RBP_ATRIUM } from "./osm";

/* Royal Bank Plaza, 200 Bay St (WZMH, 1976-79). Two triangular towers on opposite corners of the block, their
   outer faces folded into a sawtooth of projecting angled bays, all in gold-coated mirror glass (about 71 kg of
   gold went into it). North tower 26 storeys / 112 m, south tower 41 storeys / 180 m. Between them a tall glazed
   banking-hall atrium. Footprints are the OpenStreetMap outlines, which already carry the sawtooth. */

const pts = (e) => e[1];
const GOLD = [0.6, 0.42, 0.14];

export const RBP = {
  id: "rbp",
  name: "Royal Bank Plaza",
  clear: [[129.8, -59.4, 1.5], [136.6, -45.8, 1.5], [133.5, -53.6, 1.5]],
  buildings: (kit) => {
    const B = (p, o) => kit.block(kit.poly(p), o);
    const north = pts(RBP_NORTH[0]), south = pts(RBP_SOUTH[0]);
    const out = [];
    for (const [plan, h] of [[north, M(112)], [south, M(180)]]) {
      // the top two floors step in slightly
      out.push(B(plan, { base: 0, top: h - 1.0, style: 8, tint: GOLD, lit: 0.36 }));
      out.push(B(shrink(plan, 0.94), { base: h - 1.0, top: h, style: 8, tint: GOLD, lit: 0.1 }));
    }
    // the banking hall atrium linking the towers (OSM has it as a 22 m box; the glazed hall rises about 40 m)
    out.push(B(pts(RBP_ATRIUM[0]), { base: 0, top: M(40), style: 8, tint: GOLD, lit: 0.72 }));
    return out;
  },
  decor: (D) => {
    // warm floodlight wash along the tops of both towers
    const north = pts(RBP_NORTH[0]), south = pts(RBP_SOUTH[0]);
    D.band(shrink(north, 0.94), M(112) - 0.05, M(112) + 0.05, [1.3, 0.95, 0.45], 0.02);
    D.band(shrink(south, 0.94), M(180) - 0.05, M(180) + 0.05, [1.3, 0.95, 0.45], 0.02);
  },
};
