import { M } from "./util";
import { CIBC81 } from "./osm";

/* CIBC Square, 81 Bay St (WilkinsonEyre with Adamson Associates, 2021): 49 storeys, 241 m, just south of the
   Union Station rail corridor. Two glass volumes side by side, the taller north one to 241 m and the south one
   to about 219 m (OpenStreetMap heights), their faces folded into shallow facets with a white diagonal frame.
   The north tower, 141 Bay St (50 storeys, completed 2025-26), is not in the OpenStreetMap extract this city was
   built from, so it is left out rather than guessed. */

const GLASS = [0.3, 0.34, 0.4];

export const CIBC = {
  id: "cibc-square",
  name: "CIBC Square",
  clear: [[155.0, 6.5, 1.2], [154.6, 13.4, 1.2]],
  buildings: (kit) => {
    const B = (p, o) => kit.block(kit.poly(p), o);
    return CIBC81.map(([h, p]) => B(p, { base: 0, top: M(h), style: 6, tint: GLASS, lit: 0.38 }));
  },
  decor: (D) => {
    // the white diagonal frame on the long faces, read at night as faint lit lines
    const col = [0.42, 0.46, 0.52];
    for (const [h, p] of CIBC81) {
      const top = M(h);
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      for (const x of [x0 - 0.04, x1 + 0.04]) {
        // zig-zag up the face: each diagonal spans the face's depth over about 12 storeys
        const span = z1 - z0, rise = span * 1.35;
        for (let y = 0.4, k = 0; y < top - 0.5; y += rise, k++) {
          const ya = y, yb = Math.min(top - 0.2, y + rise), za = k % 2 ? z1 : z0, zb = k % 2 ? z0 : z1;
          const zbb = za + (zb - za) * ((yb - ya) / rise);
          ribbon(D, x, za, ya, x, zbb, yb, 0.09, col);
        }
      }
      D.band(p, top - 0.05, top + 0.05, [1.1, 1.2, 1.4], 0.03);
    }
  },
};

// a thin flat ribbon between two points on a wall facing along x
function ribbon(D, x, za, ya, x2, zb, yb, w, col) {
  const L = Math.hypot(zb - za, yb - ya) || 1, nz = (-(yb - ya) / L) * w, ny = ((zb - za) / L) * w;
  D.quad([x, ya - ny, za - nz], [x2, yb - ny, zb - nz], [x2, yb + ny, zb + nz], [x, ya + ny, za + nz], col);
}
