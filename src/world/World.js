import * as THREE from "three";

/* A painted mountain world the camera flies through as the page scrolls.
   Everything is procedural: no textures or models to download. */

// ---------- noise (shared shape between JS terrain and GLSL shading) ----------
function hash(x, z) {
  let h = (Math.imul(x, 374761393) + Math.imul(z, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, oct = 4) {
  let s = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += amp * noise(x * f, z * f); amp *= 0.5; f *= 2.03; }
  return s;
}
function ridged(x, z, oct = 3) {
  let s = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { const r = 1 - Math.abs(2 * noise(x * f + 17, z * f - 9) - 1); s += amp * r * r; amp *= 0.5; f *= 2.1; }
  return s;
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- landscape layout ----------
const PEAKS = [
  // the hero range
  { x: 0, z: -5, h: 64, r: 30, p: 1.5 },
  { x: -46, z: 8, h: 40, r: 24, p: 1.4 },
  { x: 50, z: 4, h: 44, r: 24, p: 1.4 },
  { x: -90, z: -8, h: 36, r: 28, p: 1.3 },
  { x: 94, z: -14, h: 40, r: 28, p: 1.3 },
  { x: -22, z: -42, h: 34, r: 24, p: 1.4 },
  { x: 30, z: -50, h: 30, r: 24, p: 1.4 },
  // the summit you climb toward
  { x: -64, z: -122, h: 74, r: 36, p: 1.5 },
  { x: -96, z: -96, h: 40, r: 26, p: 1.4 },
  // canyon walls along the river
  { x: 60, z: -132, h: 46, r: 30, p: 1.3 },
  { x: -46, z: -176, h: 40, r: 30, p: 1.3 },
  { x: 66, z: -200, h: 36, r: 30, p: 1.3 },
  // the range behind the lake
  { x: -72, z: -302, h: 58, r: 38, p: 1.4 },
  { x: 0, z: -318, h: 78, r: 42, p: 1.5 },
  { x: 74, z: -298, h: 56, r: 36, p: 1.4 },
  { x: -128, z: -276, h: 42, r: 36, p: 1.3 },
  { x: 130, z: -282, h: 44, r: 36, p: 1.3 },
];
const riverX = (z) => 8 + 14 * Math.sin(z * 0.03);
const LAKE = { x: 0, z: -238 };

export function heightAt(x, z) {
  let h = fbm(x * 0.018 + 3.1, z * 0.018 - 1.7) * 18 - 4;
  h += ridged(x * 0.03, z * 0.03) * 9;
  let crag = 0;
  for (let i = 0; i < PEAKS.length; i++) {
    const p = PEAKS[i];
    // warp the footprint so no peak is a perfect cone, then carve spurs that run down from the top
    const dx = x - p.x + (noise(x * 0.045 + i, z * 0.045) - 0.5) * p.r * 0.55;
    const dz = z - p.z + (noise(x * 0.045, z * 0.045 - i) - 0.5) * p.r * 0.55;
    const d = Math.hypot(dx, dz) / p.r;
    if (d < 1) {
      const k = Math.pow(1 - d, p.p);
      const spur = 0.78 + 0.22 * Math.abs(Math.sin(Math.atan2(dz, dx) * 2.5 + i * 1.7));
      h += p.h * k * (0.84 + 0.3 * noise(x * 0.08, z * 0.08)) * (spur + (1 - spur) * k);
      crag = Math.max(crag, k);
    }
  }
  h += ridged(x * 0.085, z * 0.085) * 10 * crag + ridged(x * 0.2, z * 0.2) * 2.2 * crag;
  h = Math.max(h, 1.5);
  const river = sstep(-55, -75, z) * (1 - sstep(-226, -240, z));
  const bank = sstep(4, 20, Math.abs(x - riverX(z)));
  h = lerp(-2.5, h, lerp(1, bank, river));
  h = lerp(-3, h, sstep(30, 60, Math.hypot(x - LAKE.x, z - LAKE.z)));
  return h;
}

// ---------- camera stations, one per page section ----------
const STATIONS = [
  { pos: [0, 24, 105], look: [0, 34, -5] }, // home
  { pos: [34, 46, 52], look: [-6, 30, -30] }, // about
  { pos: [8, 48, -30], look: [0, 12, -112] }, // what I do
  { pos: [-4, 24, -70], look: [-40, 42, -128] }, // the climb
  { pos: [-12, 122, -150], look: [22, 0, -170] }, // work, from above the river
  { pos: [20, 14, -196], look: [30, 74, -290] }, // toolkit, at night
  { pos: [0, 15, -176], look: [0, 26, -300] }, // contact, the lake
];

// ---------- GLSL ----------
const NOISE_GLSL = /* glsl */ `
float hash2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x), u.y); }
`;
const FOG_GLSL = /* glsl */ `
uniform vec3 uFogColor; uniform float uFogDensity; uniform float uNight;
vec3 applyFog(vec3 col, vec3 world){
  float d = length(world - cameraPosition) * uFogDensity;
  return mix(col, uFogColor, clamp(1.0 - exp(-d * d), 0.0, 1.0));
}
vec3 applyNight(vec3 col){ return mix(col, col * vec3(0.30, 0.32, 0.62) + vec3(0.015, 0.015, 0.05), uNight); }
`;
const WORLD_VERT = /* glsl */ `
varying vec3 vWorld; varying vec3 vNormal;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz; vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const TERRAIN_FRAG = /* glsl */ `
uniform vec3 uSun;
varying vec3 vWorld; varying vec3 vNormal;
${NOISE_GLSL}${FOG_GLSL}
void main(){
  vec3 n = normalize(vNormal);
  float slope = 1.0 - n.y;
  vec2 sp = vWorld.xz * 0.11 + vec2(vWorld.y * 0.09);
  float stroke = vnoise(sp * vec2(1.0, 3.5)) * 0.55 + vnoise(sp * vec2(2.3, 6.0) + 7.1) * 0.3 + vnoise(vWorld.xz * 0.9) * 0.15;
  float l = dot(n, uSun) + (stroke - 0.5) * 0.6;
  float b1 = smoothstep(0.0, 0.1, l), b2 = smoothstep(0.38, 0.48, l), b3 = smoothstep(0.7, 0.78, l);
  vec3 col = mix(vec3(0.098, 0.216, 0.2), vec3(0.18, 0.36, 0.24), b1);
  col = mix(col, vec3(0.37, 0.58, 0.24), b2);
  col = mix(col, vec3(0.66, 0.77, 0.3), b3);
  float rock = smoothstep(0.55, 0.8, vnoise(vWorld.xz * 0.07 + vWorld.y * 0.04)) * smoothstep(16.0, 44.0, vWorld.y) * b2;
  col = mix(col, vec3(0.88, 0.84, 0.62), rock * 0.85);
  float warm = smoothstep(0.68, 0.9, vnoise(vWorld.xz * 0.05 + 11.0)) * b2 * smoothstep(8.0, 30.0, vWorld.y);
  col = mix(col, vec3(0.86, 0.66, 0.62), warm * 0.35);
  float meadow = (1.0 - smoothstep(0.08, 0.25, slope)) * (1.0 - smoothstep(4.0, 16.0, vWorld.y));
  col = mix(col, mix(vec3(0.5, 0.64, 0.26), vec3(0.72, 0.75, 0.37), stroke), meadow * 0.7);
  col = mix(col, vec3(0.28, 0.34, 0.22), (1.0 - smoothstep(0.0, 1.8, vWorld.y)) * 0.7);
  gl_FragColor = vec4(applyFog(applyNight(col), vWorld), 1.0);
}`;
const WATER_FRAG = /* glsl */ `
uniform float uTime;
varying vec3 vWorld; varying vec3 vNormal;
${NOISE_GLSL}${FOG_GLSL}
void main(){
  vec3 v = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - max(v.y, 0.0), 3.0);
  float rip = vnoise(vWorld.xz * vec2(0.08, 0.5) + vec2(0.0, uTime * 0.3)) * 0.6 + vnoise(vWorld.xz * 0.3 - uTime * 0.1) * 0.4;
  vec3 col = mix(vec3(0.2, 0.42, 0.56), vec3(0.64, 0.84, 0.92), clamp(fres * 0.8 + rip * 0.3, 0.0, 1.0));
  col += smoothstep(0.75, 0.95, rip) * 0.14;
  gl_FragColor = vec4(applyFog(applyNight(col), vWorld), 1.0);
}`;
const SKY_VERT = /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_FRAG = /* glsl */ `
uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSun; uniform float uNight;
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  vec3 col = mix(uHorizon, uTop, pow(smoothstep(-0.05, 0.75, d.y), 0.85));
  float glow = pow(max(dot(d, uSun), 0.0), 20.0);
  col += vec3(1.0, 0.96, 0.85) * glow * 0.35 * (1.0 - uNight);
  gl_FragColor = vec4(col, 1.0);
}`;
const RIBBON_FRAG = /* glsl */ `
uniform float uTime; uniform float uAlpha;
varying vec2 vUv; varying vec3 vN; varying vec3 vW;
void main(){
  vec3 v = normalize(cameraPosition - vW);
  float face = pow(abs(dot(normalize(vN), v)), 1.5);
  float s = fract(vUv.x * 1.6 - uTime * 0.12);
  float trail = smoothstep(0.0, 0.9, s) * (1.0 - smoothstep(0.9, 1.0, s));
  float a = (0.18 + trail * 0.95) * face * uAlpha;
  vec3 col = mix(vec3(0.85, 1.0, 0.75), vec3(1.0), trail);
  gl_FragColor = vec4(col * a, a);
}`;
const RIBBON_VERT = /* glsl */ `
varying vec2 vUv; varying vec3 vN; varying vec3 vW;
void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const MOTE_VERT = /* glsl */ `
attribute float aSeed; uniform float uTime; uniform float uScale; varying float vTw;
void main(){
  vec3 p = position;
  p.y += sin(uTime * 0.4 + aSeed * 30.0) * 1.5;
  p.x += cos(uTime * 0.3 + aSeed * 20.0) * 1.5;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vTw = 0.55 + 0.45 * sin(uTime * 2.0 + aSeed * 50.0);
  gl_PointSize = uScale * (0.6 + aSeed) * 30.0 / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const MOTE_FRAG = /* glsl */ `
uniform vec3 uColor; uniform float uAlpha; varying float vTw;
void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * uAlpha * vTw; gl_FragColor = vec4(uColor * a, a); }`;
const STAR_VERT = /* glsl */ `
attribute float aSeed; uniform float uTime; varying float vTw;
void main(){ vTw = 0.6 + 0.4 * sin(uTime * (1.0 + aSeed * 2.0) + aSeed * 40.0); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = 1.2 + aSeed * 2.6; gl_Position = projectionMatrix * mv; }`;
const STAR_FRAG = /* glsl */ `
uniform float uAlpha; varying float vTw;
void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.1, d) * uAlpha * vTw; gl_FragColor = vec4(vec3(1.0, 0.98, 0.92) * a, a); }`;

// ---------- the world ----------
export default class World {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.reduced = reducedMotion;
    this.target = 0;
    this.t = 0;
    this.time = 0;
    this.last = performance.now();
    this.mobile = Math.min(window.innerWidth, window.innerHeight) < 700;

    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }));
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.mobile ? 1.5 : 1.75));

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.5, 2400);
    this.fog = new THREE.FogExp2(0xb9dcf2, 0.0042);
    this.scene.fog = this.fog;

    this.sun = new THREE.Vector3(-0.6, 0.62, 0.5).normalize();
    this.colors = {
      dayTop: new THREE.Color("#3b7ad6"), dayHorizon: new THREE.Color("#bcdcf0"),
      nightTop: new THREE.Color("#0f0d33"), nightHorizon: new THREE.Color("#3a2f88"),
      warmHorizon: new THREE.Color("#f1dcb8"),
      top: new THREE.Color(), horizon: new THREE.Color(),
    };
    this.shared = {
      uFogColor: { value: new THREE.Color() },
      uFogDensity: { value: 0.0042 },
      uNight: { value: 0 },
      uTime: { value: 0 },
      uSun: { value: this.sun },
    };

    this.posCurve = new THREE.CatmullRomCurve3(STATIONS.map((s) => new THREE.Vector3(...s.pos)), false, "centripetal");
    this.lookCurve = new THREE.CatmullRomCurve3(STATIONS.map((s) => new THREE.Vector3(...s.look)), false, "centripetal");
    this.tmpPos = new THREE.Vector3();
    this.tmpLook = new THREE.Vector3();

    this.buildSky();
    this.buildTerrain();
    this.buildWater();
    this.buildRibbon();
    this.buildMist();
    this.buildMotes();
    this.buildBird();

    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.tick = this.tick.bind(this);
    this.raf = requestAnimationFrame(this.tick);
  }

  buildSky() {
    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uTop: { value: this.colors.top }, uHorizon: { value: this.colors.horizon }, uSun: this.shared.uSun, uNight: this.shared.uNight },
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), this.skyMat);
    this.sky.renderOrder = -1;
    this.scene.add(this.sky);

    const n = 1400, pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const u = Math.random() * Math.PI * 2, y = 0.05 + Math.random() * 0.95, rr = Math.sqrt(1 - y * y);
      pos.set([Math.cos(u) * rr * 900, y * 900, Math.sin(u) * rr * 900], i * 3);
      seed[i] = Math.random() ** 3;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    this.starMat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: this.shared.uTime, uAlpha: { value: 0 } },
    });
    this.stars = new THREE.Points(g, this.starMat);
    this.stars.frustumCulled = false;
    this.scene.add(this.stars);
  }

  buildTerrain() {
    const seg = this.mobile ? 220 : 340, size = 660;
    const g = new THREE.PlaneGeometry(size, size, seg, seg);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -105);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const m = new THREE.ShaderMaterial({ vertexShader: WORLD_VERT, fragmentShader: TERRAIN_FRAG, uniforms: this.shared });
    this.scene.add(new THREE.Mesh(g, m));
  }

  buildWater() {
    const g = new THREE.PlaneGeometry(660, 660, 1, 1);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -105);
    const m = new THREE.ShaderMaterial({ vertexShader: WORLD_VERT, fragmentShader: WATER_FRAG, uniforms: this.shared });
    this.scene.add(new THREE.Mesh(g, m));
  }

  buildRibbon() {
    const pts = [];
    for (let z = -64; z >= -226; z -= 6) pts.push(new THREE.Vector3(riverX(z), 2.4 + Math.sin(z * 0.08) * 0.9, z));
    const curve = new THREE.CatmullRomCurve3(pts);
    this.ribbonMat = new THREE.ShaderMaterial({
      vertexShader: RIBBON_VERT, fragmentShader: RIBBON_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: this.shared.uTime, uAlpha: { value: 1 } },
    });
    this.scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 400, 0.45, 8), this.ribbonMat));
    const curve2 = new THREE.CatmullRomCurve3(pts.map((v, i) => v.clone().add(new THREE.Vector3(Math.sin(i * 0.7) * 1.4, 0.8 + Math.cos(i * 0.5) * 0.6, 0))));
    this.scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve2, 400, 0.18, 6), this.ribbonMat));
  }

  buildMist() {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const x = c.getContext("2d");
    const grd = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, "rgba(255,255,255,0.9)");
    grd.addColorStop(0.5, "rgba(255,255,255,0.35)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = grd;
    x.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    this.mistMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.45, fog: true });
    const spots = [
      [-70, 14, -30], [70, 16, -40], [-20, 20, -80], [40, 26, -100], [-90, 18, -140], [30, 12, -190],
      [-40, 22, -260], [60, 20, -270], [0, 30, -280], [-120, 24, -40], [120, 26, -60],
    ];
    spots.forEach(([sx, sy, sz], i) => {
      const s = new THREE.Sprite(this.mistMat);
      s.position.set(sx, sy, sz);
      const k = 70 + (i % 4) * 22;
      s.scale.set(k * 1.8, k * 0.55, 1);
      this.scene.add(s);
    });
  }

  buildMotes() {
    const n = this.mobile ? 700 : 1400, pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos.set([(Math.random() - 0.5) * 220, 4 + Math.random() * 70, 120 - Math.random() * 400], i * 3);
      seed[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    this.moteMat = new THREE.ShaderMaterial({
      vertexShader: MOTE_VERT, fragmentShader: MOTE_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: this.shared.uTime, uScale: { value: 1 }, uAlpha: { value: 0.5 }, uColor: { value: new THREE.Color(1, 1, 1) } },
    });
    const pts = new THREE.Points(g, this.moteMat);
    pts.frustumCulled = false;
    this.scene.add(pts);
  }

  buildBird() {
    this.scene.add(new THREE.HemisphereLight(0xdfefff, 0x4a6b3a, 1.6));
    const sunLight = new THREE.DirectionalLight(0xffffff, 1.4);
    sunLight.position.copy(this.sun).multiplyScalar(100);
    this.scene.add(sunLight);

    this.birdMat = new THREE.MeshLambertMaterial({ color: 0xf6f8ff, emissive: 0x7c8aa8, emissiveIntensity: 0.25, side: THREE.DoubleSide, transparent: true });
    const bird = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), this.birdMat);
    body.scale.set(0.42, 0.36, 1.7);
    bird.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8), this.birdMat);
    head.position.set(0, 0.1, -0.85);
    bird.add(head);
    const wingGeo = new THREE.BufferGeometry();
    wingGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([
      0, 0, -0.45, 1.7, 0.08, -0.2, 0, 0, 0.55,
      1.7, 0.08, -0.2, 3.6, 0, 0.55, 0, 0, 0.55,
      1.7, 0.08, -0.2, 3.6, 0, 0.55, 2.6, 0.02, 1.0,
    ]), 3));
    wingGeo.computeVertexNormals();
    this.wingR = new THREE.Mesh(wingGeo, this.birdMat);
    this.wingL = new THREE.Mesh(wingGeo, this.birdMat);
    this.wingL.scale.x = -1;
    bird.add(this.wingR, this.wingL);
    const tailGeo = new THREE.BufferGeometry();
    tailGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0, 0.6, -0.55, 0, 1.6, 0.55, 0, 1.6]), 3));
    tailGeo.computeVertexNormals();
    bird.add(new THREE.Mesh(tailGeo, this.birdMat));
    bird.scale.setScalar(0.9);
    this.bird = bird;
    this.scene.add(bird);
  }

  setProgress(t) {
    this.target = Math.max(0, Math.min(STATIONS.length - 1, t));
    if (this.first === undefined) { this.first = true; this.t = this.target; }
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.8 ? 58 : 45;
    this.camera.updateProjectionMatrix();
  }

  tick(now) {
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (!this.reduced) this.time += dt;
    this.t += (this.target - this.t) * (1 - Math.exp(-dt * (this.reduced ? 12 : 3.2)));
    const t = this.t, N = STATIONS.length - 1, s = this.shared, c = this.colors;

    // camera along the route, never below the ground
    this.posCurve.getPoint(t / N, this.tmpPos);
    this.lookCurve.getPoint(t / N, this.tmpLook);
    const sway = this.reduced ? 0 : 1;
    this.tmpPos.x += Math.sin(this.time * 0.21) * 0.8 * sway;
    this.tmpPos.y += Math.sin(this.time * 0.33) * 0.5 * sway;
    this.tmpPos.y = Math.max(this.tmpPos.y, heightAt(this.tmpPos.x, this.tmpPos.z) + 6);
    this.camera.position.copy(this.tmpPos);
    this.camera.lookAt(this.tmpLook);

    // light, sky and fog follow the story
    const night = sstep(4.35, 4.85, t) * (1 - sstep(5.3, 5.8, t));
    const dusk = sstep(5.4, 6, t);
    const aerial = Math.max(0, 1 - Math.abs(t - 4));
    c.top.copy(c.dayTop).lerp(c.nightTop, night);
    c.horizon.copy(c.dayHorizon).lerp(c.warmHorizon, dusk * 0.15).lerp(c.nightHorizon, night);
    s.uFogColor.value.copy(c.horizon);
    s.uFogDensity.value = 0.0042 - 0.0016 * aerial - 0.0012 * dusk;
    s.uNight.value = night;
    s.uTime.value = this.time;
    this.fog.color.copy(c.horizon);
    this.fog.density = s.uFogDensity.value;
    this.renderer.setClearColor(c.horizon);
    this.sky.position.copy(this.camera.position);
    this.stars.position.copy(this.camera.position);
    this.starMat.uniforms.uAlpha.value = night;
    this.mistMat.opacity = 0.45 * (1 - night * 0.8) * (1 - dusk * 0.75);
    this.ribbonMat.uniforms.uAlpha.value = 0.35 + 0.65 * sstep(1.2, 2.2, t);

    // motes turn into fireflies after dark
    const mu = this.moteMat.uniforms;
    mu.uColor.value.setRGB(1, 1 - night * 0.08, 1 - night * 0.5);
    mu.uAlpha.value = 0.45 + night * 0.5;
    mu.uScale.value = 1 + night * 0.8;

    // the bird glides ahead of the camera between the opening and the night
    const vis = sstep(0.55, 1.1, t) * (1 - sstep(3.6, 4.2, t));
    this.bird.visible = vis > 0.01;
    if (this.bird.visible) {
      const cam = this.camera, k = this.time;
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
      this.bird.position.copy(cam.position)
        .addScaledVector(fwd, 17)
        .addScaledVector(right, 4.5 + Math.sin(k * 0.4) * 3)
        .addScaledVector(up, -3.2 + Math.sin(k * 0.7) * 0.8);
      this.bird.quaternion.copy(cam.quaternion);
      this.bird.rotateZ(Math.cos(k * 0.4) * 0.3);
      this.bird.rotateX(-0.6);
      const flap = Math.sin(k * 7) * 0.55 * (0.35 + 0.65 * Math.max(0, Math.sin(k * 0.6)));
      this.wingR.rotation.z = flap + 0.12;
      this.wingL.rotation.z = -flap - 0.12;
      this.birdMat.opacity = vis;
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.renderer.dispose();
  }
}
