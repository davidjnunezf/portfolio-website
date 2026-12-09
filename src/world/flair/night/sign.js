import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FOG } from "../../shaders";
import { HSV, FOG_FADE } from "./glsl";

/* The 3D TORONTO sign in Nathan Phillips Square, on the north edge of the reflecting pool, facing Queen Street.
   Real size: letters 3 m tall on low weighted plinths, the word 22 m long (City of Toronto), set in Azo Sans Bold,
   with the Indigenous medicine wheel to the west of the first T and the maple leaf to the east of the last O.
   Translucent polycarbonate faces lit by LEDs; the default pattern gives every letter its own drifting colour. */

const H = 0.6; // letter height in units: 3 m
const DEPTH = 0.12; // 0.6 m deep letters (assumed from photos)
const PLINTH = 0.07; // 0.35 m plinths
const WORD = 4.4; // 22 m from the first T to the last O
const S = 0.2; // stroke weight as a share of the letter height (Azo Sans Bold)
// Position: the published coordinates (43.65238, -79.38374 and 43.65250, -79.38361) average to about
// (114.4, -194.0) here. The sign is centred on the reflecting pool's axis and sits just clear of its north curb,
// so it lines up with the pool in landmarks/civic/cityHall.js.
const AT = [115.5, -194.3];

// Glyph outlines in letter-height units (x right, y up). Overlapping pieces are fine: they glow the same colour.
function glyph(THREE, ch) {
  const sh = [];
  const poly = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); sh.push(s); };
  const ring = (cx, cy, rx, ry, ix, iy) => {
    const s = new THREE.Shape(); s.absellipse(cx, cy, rx, ry, 0, Math.PI * 2, false);
    const h = new THREE.Path(); h.absellipse(cx, cy, ix, iy, 0, Math.PI * 2, true);
    s.holes.push(h); sh.push(s);
  };
  if (ch === "T") {
    const w = 0.78;
    poly([[0, 1], [0, 1 - S], [w / 2 - S / 2, 1 - S], [w / 2 - S / 2, 0], [w / 2 + S / 2, 0], [w / 2 + S / 2, 1 - S], [w, 1 - S], [w, 1]]);
    return { w, sh };
  }
  if (ch === "O") {
    const w = 1.0;
    ring(w / 2, 0.5, 0.5, 0.5, 0.5 - S * 1.06, 0.5 - S * 0.94);
    return { w, sh };
  }
  if (ch === "N") {
    const w = 0.86, a = 0.62;
    poly([[0, 0], [S, 0], [S, a], [w - S, 0], [w, 0], [w, 1], [w - S, 1], [w - S, 1 - a], [S, 1], [0, 1]]);
    return { w, sh };
  }
  if (ch === "R") {
    const w = 0.76, yb = 0.4, rb = (1 - yb) / 2, cx = w - rb - 0.02, cy = yb + rb;
    poly([[0, 0], [S, 0], [S, 1], [0, 1]]);
    poly([[0, 1], [0, 1 - S], [cx, 1 - S], [cx, 1]]);
    poly([[0, yb], [cx, yb], [cx, yb + S], [0, yb + S]]);
    const s = new THREE.Shape();
    s.moveTo(cx, cy - rb); s.absarc(cx, cy, rb, -Math.PI / 2, Math.PI / 2, false);
    s.lineTo(cx, cy + rb - S); s.absarc(cx, cy, rb - S, Math.PI / 2, -Math.PI / 2, true); s.closePath();
    sh.push(s);
    poly([[0.3, yb + 0.02], [0.53, yb + 0.02], [w, 0], [w - 0.24, 0]]);
    return { w, sh };
  }
  if (ch === "leaf") {
    // the flag's eleven-point maple leaf, simplified; right half from the top point down to the stem, then mirrored
    const half = [[0, 1], [0.08, 0.86], [0.17, 0.9], [0.13, 0.63], [0.29, 0.79], [0.33, 0.71], [0.48, 0.75], [0.43, 0.6], [0.5, 0.57], [0.3, 0.4], [0.34, 0.31], [0.05, 0.35], [0.06, 0.1], [0.025, 0.1]];
    const pts = half.map(([x, y]) => [0.5 + x, y]);
    for (let k = half.length - 1; k > 0; k--) pts.push([0.5 - half[k][0], half[k][1]]);
    poly(pts);
    return { w: 1.0, sh };
  }
  return { w: 0, sh };
}

const SIGN_COL = /* glsl */ `
${HSV}
// ids: 1..7 letters, 8 maple leaf, 9..12 medicine wheel quadrants
vec3 signCol(float id, float t){
  if (id > 8.5) return id < 9.5 ? vec3(1.0, 0.78, 0.16) : id < 10.5 ? vec3(1.0, 0.1, 0.06) : id < 11.5 ? vec3(0.06, 0.06, 0.07) : vec3(0.95, 0.95, 1.0);
  if (id > 7.5) return vec3(1.0, 0.08, 0.05) * (0.88 + 0.12 * sin(t * 0.7));
  float k = id - 1.0;
  // the default multi-coloured pattern: each letter its own hue, all drifting slowly along the word
  vec3 c = hsv(fract(0.97 - k * 0.135 + t * 0.028), 0.8, 1.0);
  // about once a minute one colour washes across the word from west to east, holds, then lets go
  float tt = t + 20.0, cyc = mod(tt, 64.0);
  float w = smoothstep(0.0, 1.0, (cyc - 44.0) * 0.8 - k * 0.45) * (1.0 - smoothstep(0.0, 1.0, (cyc - 55.0) * 0.8 - k * 0.45));
  vec3 sync = hsv(fract(floor(tt / 64.0) * 0.38 + 0.08), 0.55, 1.0);
  return mix(c, sync, w);
}`;

export const torontoSign = {
  id: "toronto-sign",
  build(kit) {
    const { THREE } = kit;
    const [sx, sz] = AT;
    const parts = [];
    const tag = (geo, id) => {
      const g = geo.index ? geo.toNonIndexed() : geo;
      g.deleteAttribute("uv");
      g.setAttribute("aId", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(id), 1));
      parts.push(g);
    };
    const extrude = (shapes, x, id, scale = H) => {
      const geo = new THREE.ExtrudeGeometry(shapes, { depth: DEPTH, bevelEnabled: false, curveSegments: 18 });
      geo.scale(scale, scale, 1).translate(x, PLINTH, -DEPTH / 2);
      tag(geo, id);
    };
    const plinth = (x0, w) => tag(new THREE.BoxGeometry(w + 0.05, PLINTH, DEPTH + 0.14).translate(x0 + w / 2, PLINTH / 2, 0), 0);

    const word = "TORONTO".split("").map((c) => glyph(THREE, c));
    const ink = word.reduce((a, g) => a + g.w * H, 0), gap = (WORD - ink) / (word.length - 1);
    const centres = [];
    let x = -WORD / 2;
    word.forEach((g, k) => { extrude(g.sh, x, k + 1); plinth(x, g.w * H); centres.push(x + (g.w * H) / 2); x += g.w * H + gap; });
    // maple leaf east of the last O
    const leafX = WORD / 2 + 0.16, leaf = glyph(THREE, "leaf");
    extrude(leaf.sh, leafX, 8); plinth(leafX, H);
    // medicine wheel west of the first T: four quadrants with a thin cross between them
    const wr = H / 2, wx = -WORD / 2 - 0.16 - wr, wy = PLINTH + wr, gapW = 0.012;
    [[0, 9], [Math.PI * 1.5, 10], [Math.PI, 11], [Math.PI / 2, 12]].forEach(([a0, id]) => {
      const s = new THREE.Shape(), c = Math.cos(a0 + Math.PI / 4), sn = Math.sin(a0 + Math.PI / 4);
      const ox = c * gapW * 1.4, oy = sn * gapW * 1.4;
      s.moveTo(ox, oy); s.absarc(ox, oy, wr - gapW, a0, a0 + Math.PI / 2, false); s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: DEPTH, bevelEnabled: false, curveSegments: 10 });
      geo.translate(wx, wy, -DEPTH / 2);
      tag(geo, id);
    });
    plinth(wx - wr, H);
    centres.push(leafX + H / 2, wx);

    const geo = mergeGeometries(parts);
    const uniforms = { uTime: kit.shared.uTime, uFog: kit.shared.uFog, uFogDensity: kit.shared.uFogDensity };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: /* glsl */ `
        attribute float aId; varying float vId; varying vec3 vN; varying vec3 vWorld;
        void main(){ vId = aId; vN = normal; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; varying float vId; varying vec3 vN; varying vec3 vWorld;
        ${FOG}${SIGN_COL}
        void main(){
          float id = floor(vId + 0.5);
          vec3 n = normalize(vN);
          vec3 c;
          if (id < 0.5) c = vec3(0.045, 0.045, 0.055) * (0.75 + 0.35 * max(n.y, 0.0));
          else {
            vec3 lit = signCol(id, uTime);
            // translucent faces glow; the vinyl-wrapped sides only catch the spill
            c = abs(n.z) > 0.6 ? lit * 1.45 + 0.04 : lit * 0.28 + vec3(0.025);
          }
          gl_FragColor = vec4(fogged(c, vWorld), 1.0);
        }`,
    });
    const sign = new THREE.Mesh(geo, mat);

    // coloured light spilling onto the paving in front of and behind each letter
    const L = WORD + 2 * (H + 0.16) + 2.4, Dz = 3.2;
    const glowMat = new THREE.ShaderMaterial({
      uniforms: { ...uniforms, uCx: { value: centres } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      // the colour along the word is worked out per vertex (a column every 0.15 units), the falloff per pixel
      vertexShader: /* glsl */ `
        uniform float uTime; uniform float uCx[9];
        varying vec2 vL; varying vec3 vWorld; varying vec3 vCol;
        ${SIGN_COL}
        void main(){
          vec3 c = vec3(0.0);
          for (int k = 0; k < 9; k++) {
            float d = (position.x - uCx[k]) / 0.42;
            c += signCol(float(k + 1), uTime) * exp(-d * d);
          }
          vCol = c; vL = position.xz;
          vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vL; varying vec3 vWorld; varying vec3 vCol;
        ${FOG_FADE}
        void main(){
          float z = abs(vL.y) - ${(DEPTH / 2 + 0.07).toFixed(3)};
          float fall = exp(-max(z, 0.0) * 1.6) * smoothstep(-0.02, 0.03, z);
          gl_FragColor = vec4(vCol * fall * 0.42 * fogFade(vWorld), 1.0);
        }`,
    });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(L, Dz, Math.ceil(L / 0.15), 1).rotateX(-Math.PI / 2).translate(0, 0.065, 0), glowMat);
    glow.renderOrder = 2;

    const g = new THREE.Group();
    g.add(sign, glow);
    g.position.set(sx, 0, sz);
    return g;
  },
};
