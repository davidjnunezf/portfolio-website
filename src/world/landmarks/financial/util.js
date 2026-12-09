// Shared helpers for the hand-built Financial District towers.
// Footprints here are plain arrays of [x, z] pairs; kit.poly() turns them into the Float32Array that kit.block() wants.

export const M = (metres) => metres / 5; // metres to map units

// Rectangle centred on (cx, cz), axis-aligned to the street grid.
export const rect = (cx, cz, hw, hd) => [[cx - hw, cz - hd], [cx + hw, cz - hd], [cx + hw, cz + hd], [cx - hw, cz + hd]];

// Square-ish plan with a square bite of size n taken out of every corner ("inverted corners").
export function notched(cx, cz, hw, hd, n) {
  const x0 = cx - hw, x1 = cx + hw, z0 = cz - hd, z1 = cz + hd;
  return [
    [x0 + n, z0], [x1 - n, z0], [x1 - n, z0 + n], [x1, z0 + n], [x1, z1 - n], [x1 - n, z1 - n],
    [x1 - n, z1], [x0 + n, z1], [x0 + n, z1 - n], [x0, z1 - n], [x0, z0 + n], [x0 + n, z0 + n],
  ];
}

// Rectangle with 45-degree chamfered corners.
export function chamfered(cx, cz, hw, hd, c) {
  const x0 = cx - hw, x1 = cx + hw, z0 = cz - hd, z1 = cz + hd;
  return [[x0 + c, z0], [x1 - c, z0], [x1, z0 + c], [x1, z1 - c], [x1 - c, z1], [x0 + c, z1], [x0, z1 - c], [x0, z0 + c]];
}

export const centroid = (p) => {
  let x = 0, z = 0;
  for (const [a, b] of p) { x += a; z += b; }
  return [x / p.length, z / p.length];
};

// Pull a footprint toward its centre (f < 1) for setbacks.
export const shrink = (p, f, c = centroid(p)) => p.map(([x, z]) => [c[0] + (x - c[0]) * f, c[1] + (z - c[1]) * f]);

const signedArea = (p) => {
  let a = 0;
  for (let i = 0; i < p.length; i++) { const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % p.length]; a += x1 * z2 - x2 * z1; }
  return a / 2;
};

// Cut a rectangular notch into edge i (from p[i] to p[i+1]) of a footprint: centred at fraction t along the edge,
// halfWidth along it and depth into the building. Returns a new footprint.
export function notchEdge(p, i, t, halfWidth, depth) {
  const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length];
  const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
  // inward normal: the side the polygon's interior is on
  const s = signedArea(p) > 0 ? 1 : -1;
  const nx = -uz * s, nz = ux * s;
  const c = t * L, d0 = c - halfWidth, d1 = c + halfWidth;
  const at = (d, k) => [ax + ux * d + nx * k, az + uz * d + nz * k];
  const out = p.slice(0, i + 1);
  out.push(at(d0, 0), at(d0, depth), at(d1, depth), at(d1, 0));
  return out.concat(p.slice(i + 1));
}

/* Decorations (lit outlines, masts, spires, beacons) from every tower are collected here and merged into one mesh
   plus one set of glowing points, so the whole Financial District adds just two draw calls. Colours above 1 bloom. */
export function makeDecor(kit) {
  const { THREE } = kit;
  const P = [], C = [];
  const L = { pos: [], col: [], blink: [], size: [] };
  const tri = (a, b, c, col) => { P.push(...a, ...b, ...c); for (let k = 0; k < 3; k++) C.push(col[0], col[1], col[2]); };
  const quad = (a, b, c, d, col) => { tri(a, b, c, col); tri(a, c, d, col); };
  const D = {
    quad,
    // a vertical strip standing on the segment (x0, z0)-(x1, z1), pushed out along its normal by off
    strip(x0, z0, x1, z1, y0, y1, col, off = 0) {
      const L2 = Math.hypot(x1 - x0, z1 - z0) || 1, nx = (z1 - z0) / L2 * off, nz = -(x1 - x0) / L2 * off;
      quad([x0 + nx, y0, z0 + nz], [x1 + nx, y0, z1 + nz], [x1 + nx, y1, z1 + nz], [x0 + nx, y1, z0 + nz], col);
    },
    // a lit band around a footprint from y0 to y1, sitting just proud of the walls
    band(poly, y0, y1, col, off = 0.03) {
      const s = signedArea(poly) > 0 ? 1 : -1;
      for (let i = 0; i < poly.length; i++) {
        const [x0, z0] = poly[i], [x1, z1] = poly[(i + 1) % poly.length];
        // (dz, -dx) points outward for a positive-area footprint
        D.strip(x0, z0, x1, z1, y0, y1, col, off * s);
      }
    },
    // thin vertical light lines at given footprint corners: a short strip on each of the two walls meeting there
    corners(poly, y0, y1, w, col, which = null, off = 0.03) {
      const s = signedArea(poly) > 0 ? 1 : -1, n = poly.length;
      for (let i = 0; i < n; i++) {
        if (which && !which.includes(i)) continue;
        const [px, pz] = poly[(i + n - 1) % n], [cx, cz] = poly[i], [qx, qz] = poly[(i + 1) % n];
        const a = Math.hypot(cx - px, cz - pz), b = Math.hypot(qx - cx, qz - cz);
        const pa = [cx + (px - cx) / a * w, cz + (pz - cz) / a * w], qb = [cx + (qx - cx) / b * w, cz + (qz - cz) / b * w];
        D.strip(pa[0], pa[1], cx, cz, y0, y1, col, off * s);
        D.strip(cx, cz, qb[0], qb[1], y0, y1, col, off * s);
      }
    },
    // horizontal flat quad (e.g. a lit soffit or roof glow)
    flat(poly, y, col) {
      const [c0, c1] = centroid(poly);
      for (let i = 0; i < poly.length; i++) {
        const [x0, z0] = poly[i], [x1, z1] = poly[(i + 1) % poly.length];
        tri([c0, y, c1], [x0, y, z0], [x1, y, z1], col);
      }
    },
    // tapered prism: n sides, radius r0 at y0 to r1 at y1 (a mast section, a spire, a pyramid when r1 = 0)
    prism(x, z, y0, y1, r0, r1, n, col, rot = Math.PI / 4, cap = true) {
      for (let k = 0; k < n; k++) {
        const a0 = rot + (k / n) * Math.PI * 2, a1 = rot + ((k + 1) / n) * Math.PI * 2;
        const b0 = [x + Math.cos(a0) * r0, y0, z + Math.sin(a0) * r0], b1 = [x + Math.cos(a1) * r0, y0, z + Math.sin(a1) * r0];
        const t0 = [x + Math.cos(a0) * r1, y1, z + Math.sin(a0) * r1], t1 = [x + Math.cos(a1) * r1, y1, z + Math.sin(a1) * r1];
        quad(b0, b1, t1, t0, col);
        if (cap && r1 > 0) tri([x, y1, z], t0, t1, col);
      }
    },
    // box with its own colour; rot about y
    box(x, y0, z, hw, hd, y1, col, rot = 0) {
      const c = Math.cos(rot), s = Math.sin(rot);
      const pt = (u, v, y) => [x + u * c - v * s, y, z + u * s + v * c];
      const q = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
      for (let k = 0; k < 4; k++) { const [u0, v0] = q[k], [u1, v1] = q[(k + 1) % 4]; quad(pt(u0, v0, y0), pt(u1, v1, y0), pt(u1, v1, y1), pt(u0, v0, y1), col); }
      quad(pt(-hw, -hd, y1), pt(hw, -hd, y1), pt(hw, hd, y1), pt(-hw, hd, y1), col);
    },
    // glowing point (aircraft beacons, floodlights): blink 0 = steady, otherwise a phase 0..1
    light(x, y, z, col, blink = 0, size = 10) { L.pos.push(x, y, z); L.col.push(...col); L.blink.push(blink); L.size.push(size); },
    build() {
      const g = new THREE.Group();
      if (P.length) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
        geo.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
        geo.computeBoundingSphere();
        const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
        mesh.layers.enable(1);
        g.add(mesh);
      }
      if (L.pos.length) kit.lights(L.pos, L.col, L.blink, L.size);
      return g;
    },
  };
  return D;
}
