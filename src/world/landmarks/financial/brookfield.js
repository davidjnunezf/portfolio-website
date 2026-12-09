import { M, centroid } from "./util";
import { TDCT, BWT } from "./osm";

/* Brookfield Place, 181 Bay St (Bregman + Hamann with SOM, 1990-92).
   TD Canada Trust Tower (161 Bay): 53 storeys, roof 227 m, spire to 263 m; a chamfered square that steps back in
   octagonal tiers to a pyramid of setbacks and a needle.
   Bay Wellington Tower (181 Bay): 49 storeys, 208 m; a double-octagon plan that splits at the top into twin peaks.
   OpenStreetMap carries every setback as a separate full-height part; here each tier starts where the one below
   ends, so overlapping walls no longer flicker. Cladding is light granite piers and glass; the crowns are lit. */

const STONE = [0.2, 0.215, 0.24];

export const BROOKFIELD = {
  id: "brookfield",
  name: "Brookfield Place",
  clear: [[153.1, -46.1, 1.2], [161.7, -61.7, 0.9], [167.6, -61.7, 0.9], [164.4, -61.5, 0.8]],
  buildings: (kit) => {
    const B = (p, o) => kit.block(kit.poly(p), o);
    const out = [];
    // TD Canada Trust Tower: tiers in height order
    let base = 0;
    TDCT.forEach(([h, p], i) => {
      out.push(B(p, { base, top: M(h), style: 6, tint: STONE, lit: i < 3 ? 0.42 : 0.2 }));
      base = M(h);
    });
    // Bay Wellington Tower: three shared tiers, then the twin octagons, the link between them and the twin peaks
    const [t0, t1, t2, octA, octB, link, peakA, peakB] = BWT;
    base = 0;
    for (const [h, p] of [t0, t1, t2]) { out.push(B(p, { base, top: M(h), style: 6, tint: STONE, lit: 0.4 })); base = M(h); }
    for (const [h, p] of [octA, octB]) out.push(B(p, { base, top: M(h), style: 6, tint: STONE, lit: 0.3 }));
    out.push(B(link[1], { base, top: M(link[0]), style: 6, tint: STONE, lit: 0.2 }));
    for (const [h, p] of [peakA, peakB]) out.push(B(p, { base: M(octA[0]), top: M(h), style: 4, tint: [0.3, 0.32, 0.36], lit: 0 }));
    return out;
  },
  decor: (D) => {
    const glow = [1.0, 1.05, 1.2];
    // TD Canada Trust Tower: the needle, lit, with a beacon
    const top = TDCT[TDCT.length - 1];
    const [sx, sz] = centroid(top[1]);
    D.prism(sx, sz, M(top[0]), M(263), 0.42, 0.03, 8, [0.5, 0.53, 0.6]);
    D.light(sx, M(263) + 0.2, sz, [2.0, 0.16, 0.1], 0.3, 13);
    // light lines on the octagonal setbacks
    TDCT.slice(3).forEach(([h, p]) => D.band(p, M(h) - 0.05, M(h) + 0.04, glow, 0.03));
    // Bay Wellington Tower: pyramid caps on the twin peaks, outlined in light
    for (const [h, p] of [BWT[6], BWT[7]]) {
      const [cx, cz] = centroid(p);
      let r = 0;
      for (const [x, z] of p) r = Math.max(r, Math.hypot(x - cx, z - cz));
      D.prism(cx, cz, M(h), M(h) + 1.6, r * 0.92, 0, 8, [0.12, 0.13, 0.15], Math.PI / 8);
      D.band(p, M(h) - 0.04, M(h) + 0.05, glow, 0.03);
      D.light(cx, M(h) + 1.7, cz, [2.0, 0.16, 0.1], 0.55, 10);
    }
    for (const [h, p] of [BWT[1], BWT[2]]) D.band(p, M(h) - 0.05, M(h) + 0.04, glow, 0.03);
  },
};
