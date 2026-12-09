import { M, notchEdge } from "./util";

/* Scotia Plaza, 40 King St W (WZMH, 1988): Scotiabank's head office. 68 storeys, 275 m.
   A parallelogram plan whose north and south faces step in a sawtooth (many floors get 12 corner offices),
   clad in red Napoleon granite (quarried in Sweden, polished in Italy) around dark tinted windows.
   On the east and west faces a deeply recessed, stepped chevron is cut from floor 56 to the roof; the void is glazed.
   A 14-storey glass atrium joins it to the 1951 Bank of Nova Scotia building at 44 King St W (kept from OpenStreetMap).
   The plan is the OpenStreetMap outline with the flat east and west faces straightened. */

// starts with the flat east face (edge 0), runs anticlockwise on the map (north is -z)
const PLAN = [
  [162.45, -117.94], [162.45, -111.23], [163.31, -111.2], [163.29, -109.74], [162.47, -109.78], [162.49, -109.14], [161.67, -109.18],
  [161.63, -108.36], [161.0, -108.34], [160.96, -107.51], [160.14, -107.55], [160.05, -106.53], [159.22, -106.57], [159.24, -105.93],
  [158.61, -105.91], [158.58, -105.09], [156.3, -105.14], [156.33, -105.96], [155.51, -106.0], [155.47, -107.26], [156.33, -107.23],
  [156.33, -114.12], [155.37, -113.97], [155.38, -115.42], [156.2, -115.39], [156.18, -116.02], [157.01, -115.98], [157.1, -117.0],
  [157.92, -116.96], [157.77, -117.84], [158.59, -117.81], [158.63, -118.63], [159.51, -118.79], [159.49, -119.42], [160.12, -119.44],
  [160.15, -120.27], [162.24, -120.27], [162.26, -119.64], [163.09, -119.61], [163.07, -118.15],
];
const EAST = 0, WEST = 20; // edge indices of the flat faces
const EX = 162.45, WX = 156.33, EZ = (-117.94 - 111.23) / 2, WZ = (-107.23 - 114.12) / 2;
const ROOF = M(274.9), FLOOR = ROOF / 68;
const CHEVRON = 56 * FLOOR; // the chevron starts at floor 56
const STEPS = 6, DEPTH = 1.6;
const GRANITE = [0.27, 0.08, 0.066];

const stepWidth = (k) => 0.75 + k * 0.47; // half-width of the notch on each face, widening toward the roof

export const SCOTIA = {
  id: "scotia",
  name: "Scotia Plaza",
  clear: [[159.3, -112.6, 1.5]],
  buildings: (kit) => {
    const B = (p, o) => kit.block(kit.poly(p), o);
    const out = [B(PLAN, { base: 0, top: CHEVRON, style: 7, tint: GRANITE, lit: 0.4 })];
    const sh = (ROOF - CHEVRON) / STEPS;
    for (let k = 0; k < STEPS; k++) {
      const y0 = CHEVRON + k * sh, y1 = k === STEPS - 1 ? ROOF : y0 + sh, w = stepWidth(k);
      // west edge first so the east edge's index stays put
      let p = notchEdge(PLAN, WEST, 0.5, w, DEPTH + 0.1);
      p = notchEdge(p, EAST, 0.5, w, DEPTH + 0.1);
      out.push(B(p, { base: y0, top: y1, style: 7, tint: GRANITE, lit: 0.36 }));
      // glazed back wall of each chevron; its ends tuck into the granite
      out.push(B([[EX - DEPTH - 0.5, EZ - w - 0.06], [EX - DEPTH, EZ - w - 0.06], [EX - DEPTH, EZ + w + 0.06], [EX - DEPTH - 0.5, EZ + w + 0.06]], { base: y0, top: y1 - 0.03, style: 6, tint: [0.14, 0.13, 0.13], lit: 0.7 }));
      out.push(B([[WX + DEPTH, WZ - w - 0.06], [WX + DEPTH + 0.5, WZ - w - 0.06], [WX + DEPTH + 0.5, WZ + w + 0.06], [WX + DEPTH, WZ + w + 0.06]], { base: y0, top: y1 - 0.03, style: 6, tint: [0.14, 0.13, 0.13], lit: 0.7 }));
    }
    // the glass atrium between the tower and the 1951 bank building
    out.push(B([[153.45, -116.3], [155.75, -116.3], [155.75, -104.9], [153.45, -104.9]], { base: 0, top: M(56), style: 6, tint: [0.2, 0.21, 0.23], lit: 0.85 }));
    return out;
  },
  decor: (D) => {
    // warm uplight catching the top of the granite, and a line tracing each chevron step
    D.band(PLAN, ROOF - 0.05, ROOF + 0.05, [1.3, 0.55, 0.4], 0.03);
    const sh = (ROOF - CHEVRON) / STEPS, c = [1.2, 0.9, 0.7];
    for (let k = 0; k < STEPS; k++) {
      const y = CHEVRON + k * sh + 0.03, w = stepWidth(k);
      const y1 = k === STEPS - 1 ? ROOF : y - 0.03 + sh;
      // the outline of the stepped V: each step's ledge (the whole sill for the first) and the notch's sides
      const w0 = k === 0 ? -w : stepWidth(k - 1);
      for (const [x, z] of [[EX + 0.02, EZ], [WX - 0.02, WZ]]) {
        for (const side of [-1, 1]) {
          const za = z + side * w0, zb = z + side * w;
          if (k > 0 || side > 0) D.strip(x, za, x, zb, y - 0.05, y + 0.05, c, 0);
          D.strip(x, zb - 0.06, x, zb + 0.06, y, y1, c, 0);
        }
      }
    }
  },
};
