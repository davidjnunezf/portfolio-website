import { NOISE, FOG } from "../../shaders";
import { HSV, FOG_FADE } from "./glsl";

/* Yonge–Dundas: the video screens and billboards wrapped around the square, the brightest corner of the city.
   Placed on the real facades from the OpenStreetMap footprints: 10 Dundas East across Dundas to the north,
   the buildings along Victoria Street to the east and Dundas Square to the south, the Eaton Centre's
   corner across Yonge, and rooftop boards on the low-rise northwest corner. Everything they show is abstract:
   colour fields, tickers of made-up glyphs, tiles and poster layouts with no words, logos or brands.
   One merged mesh draws every screen; a second, additive one spills their colour onto the street. */

const CENTRE = [191, -256];

// kind: 0 video, 1 ticker, 2 tiles, 3 poster board; roof: base height for a rooftop board on legs
const SCREENS = [
  // 10 Dundas East, across Dundas to the north (33 m)
  { a: [186.4, -266.05], b: [192.5, -265.85], y: [2.6, 6.3], kind: 0, spill: 1.0 },
  { a: [186.4, -266.05], b: [192.5, -265.85], y: [1.95, 2.42], kind: 1 },
  { a: [194.5, -266.05], b: [198.55, -263.45], y: [2.3, 6.3], kind: 3, spill: 0.6 },
  { a: [184.25, -278.5], b: [184.25, -268.4], y: [0.8, 2.45], kind: 3, face: [-1, 0] },
  // northeast corner, Dundas and Victoria (33 m)
  { a: [203.8, -258.8], b: [203.8, -264.0], y: [1.2, 6.3], kind: 0, spill: 0.9 },
  { a: [204.0, -258.6], b: [210.5, -258.6], y: [3.2, 6.3], kind: 2, spill: 0.6 },
  { a: [204.0, -258.6], b: [210.5, -258.6], y: [2.5, 2.95], kind: 1 },
  // the slim tower on Victoria at Dundas Square, and the low frontage beside it
  { a: [203.85, -252.45], b: [203.85, -250.75], y: [3.0, 10.2], kind: 0, spill: 0.5 },
  { a: [203.95, -252.55], b: [205.75, -252.55], y: [3.0, 10.2], kind: 3, face: [0, -1] },
  { a: [203.85, -249.9], b: [203.85, -245.0], y: [0.9, 2.45], kind: 3 },
  // Dundas Square, the south side
  { a: [195.1, -248.5], b: [200.0, -248.45], y: [2.0, 9.5], kind: 0, spill: 1.0 },
  { a: [192.75, -248.55], b: [195.0, -248.55], y: [1.4, 5.6], kind: 2, spill: 0.5 },
  { a: [184.4, -247.9], b: [191.2, -247.9], y: [2.7, 4.5], kind: 3, roof: 2.2, spill: 0.6 },
  { a: [183.95, -248.45], b: [191.55, -248.45], y: [1.55, 1.97], kind: 1 },
  // the Eaton Centre's corner across Yonge
  { a: [171.4, -260.05], b: [177.65, -254.05], y: [1.3, 4.0], kind: 0, spill: 1.0 },
  { a: [171.4, -260.05], b: [177.65, -254.05], y: [0.85, 1.2], kind: 1 },
  { a: [179.25, -248.5], b: [179.25, -237.0], y: [2.6, 5.6], kind: 3, face: [1, 0], spill: 0.5 },
  // rooftop boards on the low northwest corner
  { a: [172.4, -266.5], b: [178.7, -266.5], y: [1.9, 3.6], kind: 3, roof: 1.3, face: [0, 1] },
  { a: [178.9, -267.0], b: [178.9, -273.4], y: [1.9, 3.6], kind: 0, roof: 1.3, face: [1, 0], spill: 0.5 },
  // neon blade signs hung off the Yonge Street frontages, lit on both sides
  ...[[-272.6, 184.2, 0.9, 2.5], [-277.0, 184.2, 0.9, 2.5], [-242.2, 183.85, 0.75, 2.05], [-237.8, 183.85, 0.75, 2.05]].flatMap(([z, x, y0, y1]) =>
    [[0, 1], [0, -1]].map((face) => ({ a: [x - 0.95, z], b: [x, z], y: [y0, y1], kind: 4, face, off: 0.012 }))),
];

const SCREEN_GLSL = /* glsl */ `
${HSV}
float h1(float n){ return fract(sin(n * 127.1 + 0.7) * 43758.5453); }
// colour k of scene n on screen s: saturated ad-like hues
vec3 pal(float s, float n, float k){
  float h = h1(s * 7.31 + n * 3.17 + k * 11.9);
  return hsv(fract(h * 1.618 + k * 0.37), 0.62 + 0.38 * h1(s + n * 1.3 + k * 2.1), 1.0);
}
float sceneLen(float seed){ return 4.0 + 3.0 * h1(seed * 1.9); }
// the overall colour a screen is throwing right now, for the light it spills
vec3 screenTone(float seed, float kind, float t){
  t += seed * 17.0;
  if (kind < 0.5) { float n = floor(t / sceneLen(seed)); return (pal(seed, n, 0.0) + pal(seed, n, 1.0)) * 0.5; }
  if (kind < 1.5) return pal(seed, floor(t / 20.0), 0.0) * 0.4;
  if (kind < 2.5) return pal(seed, floor(t * 0.4), 0.0) * 0.7;
  return pal(seed, floor(t / 9.0), 0.0) * 0.8;
}`;

const SCREEN_FRAG = /* glsl */ `
uniform float uTime;
varying vec2 vUv; varying vec4 vInfo; varying vec3 vWorld;
${NOISE}${FOG}${SCREEN_GLSL}
vec3 video(vec2 uv, float asp, float seed, float t){
  float len = sceneLen(seed);
  float n = floor(t / len), lt = mod(t, len);
  vec3 a = pal(seed, n, 0.0), b = pal(seed, n, 1.0);
  float m = floor(h1(seed * 3.1 + n * 7.7) * 5.0);
  vec2 q = vec2(uv.x * asp, uv.y);
  vec3 c;
  if (m < 1.0) { // a flowing colour field
    float f = vnoise(q * 2.2 + vec2(lt * 0.35, -lt * 0.2)) * 0.65 + vnoise(q * 5.0 - lt * 0.5) * 0.35;
    c = mix(a, b, smoothstep(0.3, 0.7, f));
  } else if (m < 2.0) { // a bold disc that pulses over a gradient, with a ring rippling out
    vec2 ctr = vec2(asp * (0.3 + 0.4 * h1(seed + n)), 0.5);
    float r = 0.27 + 0.05 * sin(lt * 3.0), d = length(q - ctr);
    c = mix(a * (0.45 + 0.55 * uv.y), b, smoothstep(r + 0.012, r - 0.012, d));
    c += 0.7 * smoothstep(0.025, 0.0, abs(d - r - 0.05 - 0.3 * fract(lt * 0.8)));
  } else if (m < 3.0) { // diagonal stripes sliding across
    c = mix(a, b, step(0.5, fract((q.x + q.y) * 2.2 - lt * 0.6)));
  } else if (m < 4.0) { // equaliser bars
    float cols = floor(asp * 7.0) + 3.0, i = floor(uv.x * cols);
    float hgt = 0.2 + 0.72 * abs(sin(lt * (1.3 + h1(i + n) * 2.0) + i));
    float bar = step(uv.y, hgt) * step(0.16, fract(uv.x * cols));
    c = mix(a * 0.22, mix(b, vec3(1.0), uv.y * 0.5), bar);
  } else { // a gradient with a white flare sweeping through
    c = mix(a, b, clamp(uv.y + 0.25 * sin(q.x * 2.0 + lt), 0.0, 1.0));
    float sx = q.x - mod(lt * 0.9, asp + 1.0) + 0.5;
    c += exp(-sx * sx * 9.0) * 0.6;
  }
  return c * (1.0 + 0.6 * smoothstep(0.1, 0.0, lt)); // a hard cut flashes for a moment
}
vec3 ticker(vec2 uv, float asp, float seed, float t){
  vec3 bg = pal(seed, floor(t / 20.0), 0.0) * 0.32;
  bg = mix(bg, bg * 2.2, step(0.86, uv.y) + step(uv.y, 0.1));
  float x = uv.x * asp / 0.62 + t * 2.4;
  float cell = floor(x), word = h1(floor(cell / 7.0) + seed);
  float gap = step(mod(cell, 7.0), 0.5 + floor(word * 2.0));
  // made-up 3x5 dot-matrix glyphs: they read as text from across the street without saying anything
  vec2 g = vec2((fract(x) - 0.15) / 0.7 * 3.0, (uv.y - 0.2) / 0.6 * 5.0), gi = floor(g);
  float inside = step(0.0, g.x) * step(g.x, 3.0) * step(0.0, g.y) * step(g.y, 5.0);
  float bit = step(0.42, h1(cell * 1.7 + gi.x * 3.1 + gi.y * 7.3 + seed));
  float far = smoothstep(0.4, 1.2, fwidth(x) * 3.0);
  float glyph = mix(inside * bit, 0.45 * step(0.2, uv.y) * step(uv.y, 0.8), far) * (1.0 - gap);
  vec3 ink = mix(vec3(1.0, 0.94, 0.78), pal(seed, cell, 2.0), step(0.75, word) * 0.6);
  return mix(bg, ink * 1.1, glyph);
}
vec3 tiles(vec2 uv, float asp, float seed, float t){
  vec2 n = vec2(max(2.0, floor(asp * 3.0 + 0.5)), 3.0);
  vec2 id = floor(uv * n), f = fract(uv * n);
  float ph = h1(id.x * 3.7 + id.y * 9.1 + seed);
  float k = floor(t * 0.4 + ph * 3.0);
  vec3 c = pal(seed, k + id.x * 1.3 + id.y * 2.9, 0.0) * (0.55 + 0.45 * f.y);
  float fw = 0.04;
  return c * step(fw, f.x) * step(f.x, 1.0 - fw) * step(fw, f.y) * step(f.y, 1.0 - fw);
}
vec3 posterDesign(vec2 uv, float asp, float seed, float n){
  vec3 a = pal(seed, n, 0.0), b = pal(seed, n, 1.0);
  vec2 q = vec2(uv.x * asp, uv.y);
  vec3 c = mix(a, a * 0.3, uv.y);
  float lay = h1(seed * 5.0 + n);
  bool right = lay < 0.5;
  vec2 ctr = vec2(right ? asp - 0.45 : 0.45, 0.5);
  if (asp < 1.0) ctr = vec2(asp * 0.5, 0.62);
  float sel = fract(lay * 3.0);
  float shape = sel < 0.33 ? smoothstep(0.35, 0.33, length(q - ctr))
    : sel < 0.66 ? step(abs(q.x - ctr.x), 0.3) * step(abs(q.y - ctr.y), 0.3)
    : step(abs(q.x - ctr.x) + abs(q.y - ctr.y), 0.4);
  c = mix(c, b, shape);
  // three lines of copy as plain bars, no words
  float tx = asp < 1.0 ? 0.08 * asp : right ? 0.12 : 0.95;
  float span = asp < 1.0 ? asp * 0.84 : asp - 1.1;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float y = asp < 1.0 ? 0.26 - fi * 0.07 : 0.68 - fi * 0.17;
    float L = span * (1.0 - 0.28 * fi) * (0.65 + 0.35 * h1(n + fi + seed));
    float th = i == 0 ? (asp < 1.0 ? 0.03 : 0.07) : (asp < 1.0 ? 0.016 : 0.035);
    c = mix(c, vec3(1.0), step(tx, q.x) * step(q.x, tx + L) * step(abs(q.y - y), th) * 0.92);
  }
  return c;
}
vec3 blade(vec2 uv, float asp, float seed, float t){
  vec3 a = pal(seed, 0.0, 0.0), b = pal(seed, 0.0, 1.0);
  float rows = max(3.0, floor(1.0 / asp * 1.1));
  float r = floor(uv.y * rows), fy = fract(uv.y * rows);
  // a made-up 3x3 glyph per row, outlined in neon; they light top to bottom, hold, then go dark together
  vec2 g = vec2((uv.x - 0.2) / 0.6 * 3.0, (fy - 0.15) / 0.7 * 3.0), gi = floor(g);
  float inside = step(0.0, g.x) * step(g.x, 3.0) * step(0.0, g.y) * step(g.y, 3.0);
  float bit = step(0.4, h1(r * 3.3 + gi.x * 1.7 + gi.y * 5.1 + seed));
  float border = 1.0 - step(0.09, uv.x) * step(uv.x, 0.91) * step(0.03, uv.y) * step(uv.y, 0.97);
  float on = step(rows - 1.0 - r, mod(t * 2.5, rows + 5.0));
  return a * 0.06 + b * inside * bit * on * 1.2 + a * border * 1.3;
}
vec3 poster(vec2 uv, float asp, float seed, float t){
  // boards change every few seconds, the new design wiping in across vertical slats
  float n = floor(t / 9.0), lt = mod(t, 9.0);
  float slat = floor(uv.x * max(4.0, asp * 6.0)) / max(4.0, asp * 6.0);
  float showNew = step(slat * 0.5, lt * 1.4);
  return posterDesign(uv, asp, seed, n - 1.0 + showNew) * 0.85;
}
void main(){
  // round away interpolation error: the hashes below would turn it into sparkle
  float seed = floor(vInfo.x * 100.0 + 0.5) * 0.01, kind = floor(vInfo.y + 0.5);
  if (kind > 8.5) { gl_FragColor = vec4(fogged(vec3(0.028, 0.028, 0.034), vWorld), 1.0); return; }
  vec2 size = vInfo.zw, uv = vUv, p = uv * size;
  float asp = size.x / size.y, t = uTime + seed * 17.0;
  vec3 c = kind < 0.5 ? video(uv, asp, seed, t) * 1.5
    : kind < 1.5 ? ticker(uv, asp, seed, t) * 1.2
    : kind < 2.5 ? tiles(uv, asp, seed, t) * 1.35
    : kind < 3.5 ? poster(uv, asp, seed, t)
    : blade(uv, asp, seed, t);
  // LED pitch shows up close
  vec2 lg = p / 0.04, lw = fwidth(lg);
  float close = 1.0 - smoothstep(0.06, 0.14, max(lw.x, lw.y));
  float dots = smoothstep(0.55, 0.25, length(fract(lg) - 0.5));
  c *= mix(1.0, 0.45 + 0.75 * dots, close);
  // a thin dark bezel
  float e = min(min(p.x, size.x - p.x), min(p.y, size.y - p.y)), ew = fwidth(e);
  c = mix(vec3(0.02, 0.02, 0.025), c, smoothstep(0.05, 0.05 + ew * 1.5, e));
  // from across the city the screens blow out into glowing patches, as they do in photographs
  c *= mix(1.0, 1.7, smoothstep(40.0, 160.0, length(vWorld - cameraPosition)));
  gl_FragColor = vec4(fogged(c, vWorld), 1.0);
}`;

export const yongeDundas = {
  id: "yonge-dundas",
  build(kit) {
    const { THREE } = kit;
    const P = [], UV = [], INFO = [], IDX = [];
    const quad = (c0, c1, c2, c3, info) => {
      // c0 bottom-left, c1 bottom-right, c2 top-right, c3 top-left, as seen from the front
      const b = P.length / 3;
      P.push(...c0, ...c1, ...c2, ...c3);
      UV.push(0, 0, 1, 0, 1, 1, 0, 1);
      for (let k = 0; k < 4; k++) INFO.push(...info);
      IDX.push(b, b + 1, b + 2, b, b + 2, b + 3);
    };
    // an oriented box (billboard backs and legs): u along the facade, n out of it
    const box = (o, u, n, hw, d0, d1, y0, y1) => {
      const pt = (s, d, y) => [o[0] + u[0] * s + n[0] * d, y, o[1] + u[1] * s + n[1] * d];
      const dark = [0, 9, 1, 1];
      quad(pt(hw, d0, y0), pt(-hw, d0, y0), pt(-hw, d0, y1), pt(hw, d0, y1), dark); // back
      quad(pt(-hw, d1, y0), pt(hw, d1, y0), pt(hw, d1, y1), pt(-hw, d1, y1), dark); // front
      quad(pt(-hw, d0, y0), pt(-hw, d1, y0), pt(-hw, d1, y1), pt(-hw, d0, y1), dark);
      quad(pt(hw, d1, y0), pt(hw, d0, y0), pt(hw, d0, y1), pt(hw, d1, y1), dark);
      quad(pt(-hw, d1, y1), pt(hw, d1, y1), pt(hw, d0, y1), pt(-hw, d0, y1), dark); // top
    };
    const spill = [];
    SCREENS.forEach((s, i) => {
      let [ax, az] = s.a, [bx, bz] = s.b;
      const L = Math.hypot(bx - ax, bz - az);
      let nx = (bz - az) / L, nz = -(bx - ax) / L;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      const want = s.face || [CENTRE[0] - mx, CENTRE[1] - mz];
      if (nx * want[0] + nz * want[1] < 0) { nx = -nx; nz = -nz; }
      // order the ends so the quad's front (counter-clockwise) faces out along n
      const ux = nz, uz = -nx; // the viewer's right, standing in front
      if ((bx - ax) * ux + (bz - az) * uz < 0) { [ax, az, bx, bz] = [bx, bz, ax, az]; }
      const off = s.off ?? (s.roof ? 0 : 0.06), [y0, y1] = s.y, seed = 1 + i * 1.37;
      const o0 = [ax + nx * off, az + nz * off], o1 = [bx + nx * off, bz + nz * off];
      quad([o0[0], y0, o0[1]], [o1[0], y0, o1[1]], [o1[0], y1, o1[1]], [o0[0], y1, o0[1]], [seed, s.kind, L, y1 - y0]);
      if (s.roof != null) {
        // a dark cabinet behind the face, on two legs down to the roof
        const c = [mx, mz], u = [ux, uz], n = [nx, nz];
        box(c, u, n, L / 2 + 0.05, -0.22, -0.01, y0 - 0.06, y1 + 0.06);
        for (const f of [-0.3, 0.3]) box([mx + ux * L * f, mz + uz * L * f], u, n, 0.07, -0.2, -0.06, s.roof, y0 - 0.06);
      }
      if (s.spill) spill.push({ a: [ax, az], b: [bx, bz], n: [nx, nz], seed, kind: s.kind, k: s.spill * Math.min(1.4, (y1 - y0) * L * 0.06 + 0.4) });
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute("aUv", new THREE.Float32BufferAttribute(UV, 2));
    geo.setAttribute("aInfo", new THREE.Float32BufferAttribute(INFO, 4));
    geo.setIndex(IDX);
    geo.computeBoundingSphere();
    const uniforms = { uTime: kit.shared.uTime, uFog: kit.shared.uFog, uFogDensity: kit.shared.uFogDensity };
    const screens = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms,
      extensions: { derivatives: true },
      vertexShader: /* glsl */ `
        attribute vec2 aUv; attribute vec4 aInfo; varying vec2 vUv; varying vec4 vInfo; varying vec3 vWorld;
        void main(){ vUv = aUv; vInfo = aInfo; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: SCREEN_FRAG,
    }));

    // the colour the screens throw onto the street and the square
    const N = spill.length;
    const src = spill.map((s) => new THREE.Vector4(s.a[0], s.a[1], s.b[0], s.b[1]));
    const inf = spill.map((s) => new THREE.Vector4(s.seed, s.kind, s.k, 0));
    const nrm = spill.map((s) => new THREE.Vector2(s.n[0], s.n[1]));
    const spillMat = new THREE.ShaderMaterial({
      uniforms: { ...uniforms, uSrc: { value: src }, uInf: { value: inf }, uNrm: { value: nrm } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      // worked out per vertex on a 2-unit grid: the pools are soft, and phones are spared a loop per pixel
      vertexShader: /* glsl */ `
        uniform float uTime; uniform vec4 uSrc[${N}]; uniform vec4 uInf[${N}]; uniform vec2 uNrm[${N}];
        varying vec3 vWorld; varying vec3 vCol;
        ${SCREEN_GLSL}
        void main(){
          vec4 w = modelMatrix * vec4(position, 1.0);
          vec2 p = w.xz;
          vec3 c = vec3(0.0);
          for (int i = 0; i < ${N}; i++) {
            vec2 a = uSrc[i].xy, b = uSrc[i].zw, ab = b - a;
            float h = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
            float d = length(p - a - ab * h);
            float side = smoothstep(-0.6, 1.2, dot(p - a, uNrm[i]));
            c += screenTone(uInf[i].x, uInf[i].y, uTime) * uInf[i].z * exp(-d * 0.42) * side;
          }
          // and a general wash over the whole intersection
          float r = length(p - vec2(${CENTRE[0]}.0, ${CENTRE[1]}.0));
          c += vec3(0.62, 0.5, 0.62) * 0.2 * exp(-r * r * 0.003);
          vCol = c * 0.36; vWorld = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vWorld; varying vec3 vCol;
        ${FOG_FADE}
        void main(){ gl_FragColor = vec4(vCol * fogFade(vWorld), 1.0); }`,
    });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(52, 50, 26, 25).rotateX(-Math.PI / 2).translate(CENTRE[0] - 2, 0.075, CENTRE[1] + 1), spillMat);
    glow.renderOrder = 2;

    // fountain jets in the square's paving, and chasing marquee bulbs along the canopy
    const lp = [], lc = [], lb = [], ls = [];
    for (let i = 0; i < 10; i++) for (const z of [-254.4, -253.1]) { lp.push(183.6 + i * 0.95, 0.08, z); lc.push(0.35, 0.55, 0.8); lb.push(0); ls.push(1.0); }
    const run = [[186.0, -260.3], [194.4, -257.6], [199.8, -254.9]];
    let k = 0;
    for (let s = 1; s < run.length; s++) {
      const [x0, z0] = run[s - 1], [x1, z1] = run[s], L = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(L / 0.32);
      for (let j = 0; j < n; j++, k++) { const f = j / n; lp.push(x0 + (x1 - x0) * f, 2.28, z0 + (z1 - z0) * f + 0.12); lc.push(1.5, 1.05, 0.55); lb.push((k * 0.045) % 1); ls.push(2.6); }
    }
    const bulbs = kit.lights(lp, lc, lb, ls);
    kit.scene.remove(bulbs);

    // the haze over the square catches all that light, so the corner glows above the rooftops from afar
    const cv = document.createElement("canvas");
    cv.width = cv.height = 64;
    const cg = cv.getContext("2d"), grad = cg.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255,255,255,1)"); grad.addColorStop(0.35, "rgba(255,255,255,0.35)"); grad.addColorStop(1, "rgba(255,255,255,0)");
    cg.fillStyle = grad; cg.fillRect(0, 0, 64, 64);
    this.haze = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.haze.scale.set(56, 34, 1);
    this.haze.position.set(CENTRE[0], 8, CENTRE[1]);

    const g = new THREE.Group();
    g.add(screens, glow, bulbs, this.haze);
    return g;
  },
  update(t, dt, city) {
    // drifts between the magentas, blues and warm whites the screens throw most; seen from afar only,
    // since up close the screens speak for themselves
    const d = city.camera.position.distanceTo(this.haze.position), far = Math.min(1, Math.max(0, (d - 45) / 90));
    const h = 0.82 + 0.12 * Math.sin(t * 0.13), s = 0.45 + 0.2 * Math.sin(t * 0.31 + 1);
    this.haze.material.color.setHSL(h % 1, s, 0.5).multiplyScalar(0.8 * far);
    this.haze.visible = far > 0;
  },
};
