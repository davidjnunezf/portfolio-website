import { M, rect } from "./util";

/* Toronto-Dominion Centre (Ludwig Mies van der Rohe, 1967-1991). Matte-black painted steel with exposed I-section
   mullions on a 1.5 m (5 ft) module, bronze-tinted glass, a tall glazed lobby recessed behind the columns, and the
   top floors closed with dark louvres. Footprints follow OpenStreetMap, snapped to whole 5 ft modules.
   Heights from the TD Centre's published figures. The single-storey Banking Pavilion sits at King and Bay. */

const MOD = M(1.524); // one mullion bay
const BAY = 6; // columns every six modules (9.1 m)
const BLACK = [0.032, 0.032, 0.038];

// [id, centre x, centre z, modules along x, modules along z, height m, lit share]
const TOWERS = [
  ["td-bank", 123.74, -77.97, 48, 26, 222.86, 0.46], // 66 Wellington St W, 56 storeys
  ["td-north", 111.71, -90.57, 36, 22, 182.88, 0.42], // 77 King St W, 46 storeys
  ["td-west", 96.34, -76.93, 17, 23, 128.02, 0.38], // 100 Wellington St W, 32 storeys
  ["td-south", 115.34, -59.66, 36, 24, 153.57, 0.4], // 79 Wellington St W, 36 storeys
  ["td-222bay", 137.81, -79.3, 24, 40, 133.2, 0.36], // 222 Bay St (Ernst & Young Tower), 31 storeys
];
const LOBBY = 1.45; // two-storey lobby
const RECESS = MOD * 2; // lobby glass set back behind the column line
const MECH = 1.25; // louvred mechanical floors at the top

const PAVILION = { x: 133.05, z: -90.05, n: 30, h: 2.1 };

export const TD = {
  id: "td-centre",
  name: "TD Centre",
  clear: [[123.7, -78.0, 2], [111.7, -90.5, 2], [96.3, -77.0, 2], [115.3, -59.6, 2], [137.9, -79.3, 2], [133.1, -90.1, 2]],
  buildings: (kit) => {
    const B = (pts, o) => kit.block(kit.poly(pts), o);
    const out = [];
    for (const [, x, z, nx, nz, h, lit] of TOWERS) {
      const hw = (nx * MOD) / 2, hd = (nz * MOD) / 2, top = M(h);
      out.push(B(rect(x, z, hw - RECESS, hd - RECESS), { base: 0, top: LOBBY, style: 6, tint: BLACK, lit: 0.95 }));
      out.push(B(rect(x, z, hw, hd), { base: LOBBY, top: top - MECH, style: 6, tint: BLACK, lit }));
      out.push(B(rect(x, z, hw, hd), { base: top - MECH, top, style: 6, tint: [0.026, 0.026, 0.03], lit: 0 }));
    }
    // Banking Pavilion: a double-height glass hall under a deep black steel roof
    const P = PAVILION, ph = (P.n * MOD) / 2;
    out.push(B(rect(P.x, P.z, ph - 0.2, ph - 0.2), { base: 0, top: P.h - 0.4, style: 6, tint: BLACK, lit: 1 }));
    out.push(B(rect(P.x, P.z, ph, ph), { base: P.h - 0.4, top: P.h, style: 4, tint: [0.03, 0.03, 0.035], lit: 0 }));
    return out;
  },
  decor: (D, kit) => {
    const col = [0.022, 0.022, 0.026], soffit = [0.09, 0.08, 0.065];
    for (const [, x, z, nx, nz] of TOWERS) {
      const hw = (nx * MOD) / 2, hd = (nz * MOD) / 2;
      // the lit soffit over the recessed lobby, and black columns standing out at the column line
      D.flat(rect(x, z, hw, hd), LOBBY - 0.01, soffit);
      const cw = 0.09;
      if (kit.mobile) continue; // phones skip the lobby columns
      for (let k = 0; k <= nx; k += BAY) { const px = x - hw + k * MOD; D.box(px, 0, z - hd + cw, cw, cw, LOBBY, col); D.box(px, 0, z + hd - cw, cw, cw, LOBBY, col); }
      for (let k = BAY; k < nz; k += BAY) { const pz = z - hd + k * MOD; D.box(x - hw + cw, 0, pz, cw, cw, LOBBY, col); D.box(x + hw - cw, 0, pz, cw, cw, LOBBY, col); }
    }
    const P = PAVILION, ph = (P.n * MOD) / 2;
    D.flat(rect(P.x, P.z, ph, ph), P.h - 0.41, [0.16, 0.13, 0.09]);
    for (let k = 0; k <= P.n && !kit.mobile; k += 3) {
      const t = -ph + k * MOD;
      D.box(P.x + t, 0, P.z - ph + 0.05, 0.05, 0.05, P.h - 0.4, col); D.box(P.x + t, 0, P.z + ph - 0.05, 0.05, 0.05, P.h - 0.4, col);
      D.box(P.x - ph + 0.05, 0, P.z + t, 0.05, 0.05, P.h - 0.4, col); D.box(P.x + ph - 0.05, 0, P.z + t, 0.05, 0.05, P.h - 0.4, col);
    }
  },
};
