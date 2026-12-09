import * as THREE from "three";
import { STREET_LABELS } from "./streets";

/* Street names for explore mode, in one merged mesh (one draw call).
   Each label is pinned to a real street's centre line, faces the screen at a constant size, turns to follow the
   street the way map apps do, flips so it never reads upside down, and fades out with distance.
   The same anchors put names on the minimap when it's zoomed in. */

const VERT = /* glsl */ `
attribute vec2 aCorner;
attribute vec2 aDir;
attribute vec4 aRect;
attribute vec2 aSize;
uniform vec2 uRes;
uniform float uPx;
uniform float uOn;
uniform float uFar;
varying vec2 vUv;
varying float vA;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float dist = length(mv.xyz);
  // pull the label a few units toward the camera so the road and the kerbside walls don't cut into it
  vec4 c0 = projectionMatrix * vec4(mv.xyz * max(0.3, (dist - 6.0) / dist), 1.0);
  vec4 c1 = projectionMatrix * modelViewMatrix * vec4(position + vec3(aDir.x, 0.0, aDir.y) * 6.0, 1.0);
  vec2 d = (c1.xy / max(c1.w, 1e-3) - c0.xy / c0.w) * uRes * 0.5;
  float len = length(d);
  d = len > 1e-3 ? d / len : vec2(1.0, 0.0);
  if (d.x < -0.08 || (d.x < 0.08 && d.y < 0.0)) d = -d; // keep it upright: left to right, or bottom to top
  vec2 n = vec2(-d.y, d.x);
  vec2 off = (d * aCorner.x * aSize.x + n * aCorner.y * aSize.y) * 0.5 * uPx;
  float near = 1.0 - smoothstep(uFar * 0.68, uFar, dist);
  // a street that runs straight at the camera is a dot on screen: its name would spin, so hide it
  float along = smoothstep(3.0, 9.0, len);
  vA = uOn * near * along * step(0.0, c0.w) * step(0.0, c1.w);
  gl_Position = vA < 0.002 ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(c0.xy + off / uRes * 2.0 * c0.w, c0.zw);
  vUv = mix(aRect.xy, aRect.zw, aCorner * 0.5 + 0.5);
}`;

const FRAG = /* glsl */ `
uniform sampler2D uMap;
varying vec2 vUv;
varying float vA;
void main() {
  vec4 t = texture2D(uMap, vUv);
  float a = t.a * vA;
  if (a < 0.01) discard;
  gl_FragColor = vec4(t.rgb, a);
}`;

const FONT = '"Geist Variable", ui-sans-serif, system-ui, sans-serif';

export function makeStreetNames({ px = 1, far = 300 } = {}) {
  const names = [...new Set(STREET_LABELS.map((l) => l[0]))];
  // atlas: text drawn at twice its on-screen size, a light ink with a dark halo so it reads over lit windows
  const FS = 28, SW = 256, SH = 44, COLS = 4, ROWS = Math.ceil(names.length / COLS);
  const cv = document.createElement("canvas");
  cv.width = SW * COLS;
  cv.height = SH * ROWS;
  const g = cv.getContext("2d");
  g.font = `600 ${FS}px ${FONT}`;
  if ("letterSpacing" in g) g.letterSpacing = "0.5px";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  const rects = {};
  names.forEach((name, i) => {
    const cx = (i % COLS) * SW + SW / 2, cy = Math.floor(i / COLS) * SH + SH / 2;
    const tw = g.measureText(name).width, s = Math.min(1, (SW - 18) / tw), w = Math.ceil(tw * s) + 18;
    g.save();
    g.translate(cx, cy + 1);
    g.scale(s, 1);
    g.lineWidth = 7;
    g.strokeStyle = "rgba(6, 6, 20, 0.92)";
    g.strokeText(name, 0, 0);
    g.fillStyle = "rgb(196, 192, 232)"; // stays under the bloom threshold so the letters stay crisp
    g.fillText(name, 0, 0);
    g.restore();
    const x0 = cx - w / 2, y0 = cy - SH / 2;
    rects[name] = { uv: [x0 / cv.width, 1 - (y0 + SH) / cv.height, (x0 + w) / cv.width, 1 - y0 / cv.height], w: w / 2, h: SH / 2 };
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = 4;

  const n = STREET_LABELS.length, P = [], C = [], D = [], Rc = [], Z = [], I = [];
  STREET_LABELS.forEach(([name, x, z, dx, dz, y], k) => {
    const r = rects[name];
    for (const [cx, cy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      P.push(x, y, z);
      C.push(cx, cy);
      D.push(dx, dz);
      Rc.push(...r.uv);
      Z.push(r.w, r.h);
    }
    const b = k * 4;
    I.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute("aCorner", new THREE.Float32BufferAttribute(C, 2));
  geo.setAttribute("aDir", new THREE.Float32BufferAttribute(D, 2));
  geo.setAttribute("aRect", new THREE.Float32BufferAttribute(Rc, 4));
  geo.setAttribute("aSize", new THREE.Float32BufferAttribute(Z, 2));
  geo.setIndex(I);
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    uniforms: { uMap: { value: tex }, uRes: { value: new THREE.Vector2(1, 1) }, uPx: { value: px }, uOn: { value: 0 }, uFar: { value: far } },
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  mesh.name = `street names (${n})`;
  return mesh;
}

// Each street as a line through its anchors, for placing a name wherever the minimap is looking.
const LINES = (() => {
  const by = new Map();
  for (const [label, x, z] of STREET_LABELS) {
    const base = label.replace(/ [WE]$/, "");
    if (!by.has(base)) by.set(base, { base, split: base !== label, pts: [] });
    by.get(base).pts.push([x, z]);
  }
  return [...by.values()];
})();

// Draw up to `max` street names on the minimap, each on the point of its street closest to the middle of the view.
export function drawMinimapStreetNames(g, { cx, cz, ang, sc, R }, fontPx, max = 4) {
  const cs = Math.cos(ang), sn = Math.sin(ang), picks = [];
  for (const L of LINES) {
    let best = null;
    for (let i = 0; i < L.pts.length - 1; i++) {
      const [ax, az] = L.pts[i], [bx, bz] = L.pts[i + 1], ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez || 1;
      const t = Math.max(0, Math.min(1, ((cx - ax) * ex + (cz - az) * ez) / l2)), x = ax + ex * t, z = az + ez * t;
      const d = Math.hypot(x - cx, z - cz);
      if (!best || d < best.d) best = { d, x, z, ex, ez };
    }
    if (best && best.d * sc < R * 0.72) picks.push({ L, ...best });
  }
  picks.sort((a, b) => a.d - b.d);
  g.save();
  g.font = `600 ${fontPx}px ${FONT}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  g.lineWidth = fontPx * 0.32;
  g.strokeStyle = "rgba(10, 11, 30, 0.9)";
  g.fillStyle = "rgba(226, 224, 255, 0.92)";
  const placed = [];
  for (const p of picks) {
    if (placed.length >= max) break;
    const ex = p.ex / Math.hypot(p.ex, p.ez), ez = p.ez / Math.hypot(p.ex, p.ez);
    let sx = R + ((p.x - cx) * cs - (p.z - cz) * sn) * sc, sy = R + ((p.x - cx) * sn + (p.z - cz) * cs) * sc;
    let dx = ex * cs - ez * sn, dy = ex * sn + ez * cs;
    if (dx < -0.08 || (dx < 0.08 && dy > 0)) { dx = -dx; dy = -dy; }
    // slide along the street, away from the "you are here" arrow in the middle
    if (Math.hypot(sx - R, sy - R) < fontPx * 2.2) { sx += dx * fontPx * 3; sy += dy * fontPx * 3; }
    if (placed.some(([qx, qy]) => Math.hypot(qx - sx, qy - sy) < fontPx * 1.6)) continue;
    placed.push([sx, sy]);
    const label = p.L.split ? `${p.L.base} ${p.x < 182.5 ? "W" : "E"}` : p.L.base;
    g.save();
    g.translate(sx, sy);
    g.rotate(Math.atan2(dy, dx));
    g.strokeText(label, 0, 0);
    g.fillText(label, 0, 0);
    g.restore();
  }
  g.restore();
}
