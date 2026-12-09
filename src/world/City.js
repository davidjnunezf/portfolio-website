import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

/* A small, stylised downtown Toronto at night that the camera flies through as the page scrolls.
   Everything is procedural: no models or textures. Colours are authored as final screen values. */
THREE.ColorManagement.enabled = false;

let s0 = 20261209;
const rand = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- the street grid ----------
const PITCH = 16, HALF_STREET = 2.5;
const CITY = { x0: -112, x1: 144, z0: -192, z1: -16 };
const CORE = { x: 24, z: -64 };
const CN = { x: -34, z: -26 };
const DOME = { x: -60, z: -30 };
const isRailLands = (x, z) => x > -84 && x < -16 && z > -48;
const isPark = (i, j) => (i === -1 && j === -7) || (i === 5 && j === -10);

// ---------- camera stops, one per page section ----------
const STATIONS = [
  { pos: [12, 9, 150], look: [8, 34, -40] }, // home: the skyline from the lake
  { pos: [14, 72, 32], look: [-16, 66, -32] }, // about: up beside the CN Tower
  { pos: [44, 70, -4], look: [30, 14, -84] }, // what I do: over the financial district
  { pos: [124, 11, -2], look: [-34, 30, -26] }, // experience: along the Gardiner toward the tower
  { pos: [32, 230, -60], look: [32, 0, -68] }, // work: the map view
  { pos: [72, 66, -18], look: [0, 40, -112] }, // toolkit: across the rooftops after hours
  { pos: [-84, 15, 128], look: [-4, 30, -36] }, // contact: back across the water past the islands
];

// ---------- GLSL ----------
const NOISE = /* glsl */ `
float hash2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x), u.y); }`;
const FOG = /* glsl */ `
uniform vec3 uFog; uniform float uFogDensity;
vec3 fogged(vec3 col, vec3 w){ float d = length(w - cameraPosition) * uFogDensity; return mix(col, uFog, clamp(1.0 - exp(-d * d), 0.0, 1.0)); }`;
const SIMPLE_VERT = /* glsl */ `
varying vec3 vWorld; varying vec3 vN;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;

const BUILDING_VERT = /* glsl */ `
attribute float aSeed; attribute vec3 aTint; attribute float aLit; attribute vec3 aCrown;
varying vec3 vP; varying vec3 vScale; varying vec3 vN; varying vec3 vWorld; varying float vSeed; varying vec3 vTint; varying float vLit; varying vec3 vCrown;
void main(){
  mat4 im = instanceMatrix;
  vScale = vec3(length(im[0].xyz), length(im[1].xyz), length(im[2].xyz));
  vP = position * vScale; vN = normal; vSeed = aSeed; vTint = aTint; vLit = aLit; vCrown = aCrown;
  vec4 w = modelMatrix * im * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const BUILDING_FRAG = /* glsl */ `
uniform float uTime;
varying vec3 vP; varying vec3 vScale; varying vec3 vN; varying vec3 vWorld; varying float vSeed; varying vec3 vTint; varying float vLit; varying vec3 vCrown;
${NOISE}${FOG}
void main(){
  float top = step(0.5, vN.y);
  float sd = floor(vSeed * 97.0 + 0.5);
  vec2 nn = floor(vN.xz + 0.5);
  // each building gets its own window rhythm: punched windows or a glass curtain wall
  float curtain = step(0.66, hash2(vec2(sd * 0.37, 4.1)));
  vec2 cell = mix(vec2(0.95, 1.2), vec2(1.45, 1.5), hash2(vec2(sd * 0.71, 2.3)));
  vec2 fc = abs(vN.x) > 0.5 ? vec2(vP.z, vP.y) : vec2(vP.x, vP.y);
  vec2 id = floor(fc / cell); vec2 f = fract(fc / cell);
  vec2 inset = mix(vec2(0.18, 0.22), vec2(0.05, 0.1), curtain);
  float win = step(inset.x, f.x) * step(f.x, 1.0 - inset.x) * step(inset.y, f.y) * step(f.y, 1.0 - inset.y) * step(1.6, vP.y);
  float r = hash2(id * 0.731 + vec2(sd * 1.37, sd * 0.61) + nn * 5.3);
  float r2 = hash2(id * 1.913 + vec2(sd * 0.29, 7.7) + nn * 2.1);
  float floorOn = step(0.14, hash2(vec2(id.y * 0.913, sd * 2.17)));
  float lit = step(1.0 - vLit, r) * floorOn;
  vec3 warm = vec3(1.0, 0.76, 0.44), cool = vec3(0.7, 0.84, 1.0), screen = vec3(0.35, 0.5, 0.95);
  vec3 wc = mix(warm, cool, step(0.62, hash2(vec2(sd * 0.53, floor(id.y / 3.0) * 0.37))));
  wc = mix(wc, screen, step(0.93, r2));
  float h01 = vP.y / vScale.y;
  vec3 facade = vTint * (0.5 + 0.55 * h01);
  vec3 glass = mix(facade * 1.25, uFog * 0.55, 0.25 + 0.35 * h01) + vec3(0.01, 0.012, 0.03);
  vec3 col = facade;
  col = mix(col, glass, win * (1.0 - lit));
  col = mix(col, wc * (0.62 + 0.42 * r2), win * lit);
  col = mix(col, col * 0.82, curtain * step(0.5, fract(fc.y / cell.y * 0.5)) * win);
  col += vec3(1.0, 0.55, 0.3) * 0.3 * (1.0 - smoothstep(0.0, 2.2, vP.y)) * (1.0 - top);
  float crown = step(28.0, vScale.y) * smoothstep(vScale.y - 1.4, vScale.y - 0.5, vP.y) * (1.0 - top);
  col += vCrown * crown * 1.3;
  col = mix(col, vTint * 0.5 + vec3(0.01), top);
  gl_FragColor = vec4(fogged(col, vWorld), 1.0);
}`;

const GROUND_FRAG = /* glsl */ `
uniform float uTime;
varying vec3 vWorld; varying vec3 vN;
${NOISE}${FOG}
void main(){
  vec2 g = vWorld.xz;
  vec2 off = g - floor(g / 16.0 + 0.5) * 16.0;
  vec2 m = abs(off);
  float inCity = step(-120.0, g.x) * step(g.x, 152.0) * step(-200.0, g.y) * step(g.y, -4.0);
  float street = max(step(m.x, 2.5), step(m.y, 2.5)) * inCity;
  vec3 col = mix(vec3(0.025, 0.028, 0.045), vec3(0.05, 0.052, 0.07), street);
  float dash = step(m.x, 0.08) * step(0.5, fract(g.y * 0.25)) + step(m.y, 0.08) * step(0.5, fract(g.x * 0.25));
  col += vec3(0.5, 0.42, 0.2) * dash * 0.25 * inCity;
  float pool = exp(-dot(off, off) / 22.0);
  float lx = m.x - 2.8, lz = m.y - 2.8;
  float lamps = exp(-lx * lx * 1.2) * pow(0.5 + 0.5 * cos(g.y * 0.785), 6.0) + exp(-lz * lz * 1.2) * pow(0.5 + 0.5 * cos(g.x * 0.785), 6.0);
  col += vec3(1.0, 0.6, 0.28) * (pool * 0.4 + lamps * 0.12) * inCity;
  // the rest of the city keeps going past the grid as scattered lights
  vec2 cellp = floor(g * 0.55);
  float dot1 = step(0.93, hash2(cellp)) * smoothstep(0.35, 0.0, length(fract(g * 0.55) - 0.5));
  col += mix(vec3(1.0, 0.7, 0.4), vec3(0.7, 0.85, 1.0), hash2(cellp + 3.0)) * dot1 * 0.7 * (1.0 - inCity);
  float qy = g.y + 3.0;
  col += vec3(0.95, 0.7, 0.5) * exp(-qy * qy * 0.6) * 0.5;
  gl_FragColor = vec4(fogged(col, vWorld), 1.0);
}`;

const WATER_FRAG = /* glsl */ `
uniform float uTime; uniform vec3 uHorizon; uniform vec3 uLed; uniform vec3 uMoonDir;
varying vec3 vWorld; varying vec3 vN;
${NOISE}${FOG}
void main(){
  vec3 v = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - max(v.y, 0.0), 4.0);
  vec3 col = mix(vec3(0.008, 0.012, 0.03), uHorizon * 0.75, fres);
  float rip = vnoise(vec2(vWorld.x * 0.9, vWorld.z * 0.13 + uTime * 0.35));
  float rip2 = vnoise(vec2(vWorld.x * 0.3 + 3.0, vWorld.z * 0.05 - uTime * 0.12));
  float cols = pow(vnoise(vec2(vWorld.x * 0.16, 1.7)), 3.0) * 2.0 + pow(vnoise(vec2(vWorld.x * 0.45, 8.3)), 5.0) * 2.4;
  float cityX = smoothstep(-130.0, -100.0, vWorld.x) * (1.0 - smoothstep(150.0, 180.0, vWorld.x));
  float shore = exp(-max(vWorld.z, 0.0) * 0.011);
  vec3 refl = mix(vec3(1.0, 0.72, 0.42), vec3(0.7, 0.85, 1.0), rip2) * cols * cityX;
  float cx = (vWorld.x + 34.0) * 0.3;
  refl += uLed * exp(-cx * cx) * 2.4;
  col += refl * smoothstep(0.42, 0.85, rip) * shore * 0.6;
  vec3 r = reflect(-v, vec3(0.0, 1.0, 0.0));
  float glint = pow(max(dot(r, uMoonDir), 0.0), 140.0) * smoothstep(0.6, 0.92, rip);
  col += vec3(1.0, 0.95, 0.85) * glint * 0.55;
  gl_FragColor = vec4(fogged(col, vWorld), 1.0);
}`;

const SKY_VERT = /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_FRAG = /* glsl */ `
uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uMoonDir;
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.18, d.y));
  col = mix(col, uTop, smoothstep(0.15, 0.75, d.y));
  float m = dot(d, uMoonDir);
  col += vec3(1.0, 0.96, 0.88) * smoothstep(0.99975, 0.99988, m) * 1.1;
  col += vec3(0.55, 0.5, 0.7) * (pow(max(m, 0.0), 300.0) * 0.4 + pow(max(m, 0.0), 12.0) * 0.08);
  gl_FragColor = vec4(col, 1.0);
}`;

const TOWER_FRAG = /* glsl */ `
uniform float uTime; uniform vec3 uLedA; uniform vec3 uLedB;
varying vec3 vWorld; varying vec3 vN;
${FOG}
void main(){
  float y = vWorld.y;
  float wave = 0.5 + 0.5 * sin(y * 0.09 - uTime * 0.8);
  vec3 led = mix(uLedA, uLedB, wave);
  float face = 0.35 + 0.65 * abs(dot(normalize(vN.xz + 1e-4), normalize(vec2(0.6, 1.0))));
  vec3 col = vec3(0.12, 0.12, 0.16) * face + led * (0.55 + 0.35 * face) * (1.0 - smoothstep(64.0, 70.0, y) * 0.6);
  gl_FragColor = vec4(fogged(col, vWorld), 1.0);
}`;

const LIGHTS_VERT = /* glsl */ `
attribute vec4 aCar; attribute vec3 aRange; attribute vec3 aColor;
uniform float uTime; uniform float uPx;
varying vec3 vColor; varying float vFade;
void main(){
  float len = aRange.y;
  float s = aRange.x + mod(aRange.z + uTime * aCar.w * aCar.z, len);
  vec3 p = aCar.x < 0.5 ? vec3(s, aCar.y, position.z) : vec3(position.x, aCar.y, s);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vColor = aColor;
  vFade = 1.0 - smoothstep(0.0, 6.0, min(s - aRange.x, aRange.x + len - s));
  gl_PointSize = clamp(uPx * 170.0 / -mv.z, 2.0, 26.0);
  gl_Position = projectionMatrix * mv;
}`;
const GLOW_FRAG = /* glsl */ `
varying vec3 vColor; varying float vFade;
void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vColor * a * (1.0 - vFade), 1.0); }`;
const STATIC_LIGHTS_VERT = /* glsl */ `
attribute vec3 aColor; attribute float aBlink; attribute float aSize;
uniform float uTime; uniform float uPx;
varying vec3 vColor; varying float vFade;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float on = aBlink > 0.0 ? step(0.55, fract(uTime * 0.7 + aBlink)) : 1.0;
  vColor = aColor * on; vFade = 0.0;
  gl_PointSize = clamp(uPx * aSize * 60.0 / -mv.z, 1.0, 26.0);
  gl_Position = projectionMatrix * mv;
}`;

export default class City {
  constructor(canvas, { reducedMotion = false, minimap = null } = {}) {
    this.canvas = canvas;
    this.reduced = reducedMotion;
    this.snap = /[?&]snap\b/.test(window.location.search); // jump straight to each camera stop, for screenshots
    if (this.snap) window.__city = this;
    this.target = 0;
    this.t = 0;
    this.time = 0;
    this.lift = 0;
    this.frame = 0;
    this.last = performance.now();
    this.mobile = Math.min(window.innerWidth, window.innerHeight) < 700;
    this.px = Math.min(window.devicePixelRatio || 1, this.mobile ? 1.5 : 1.6);

    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }));
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.setPixelRatio(this.px);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.5, 1800);
    this.scene.fog = new THREE.FogExp2(0x1a1230, 0.0034);

    this.moonDir = new THREE.Vector3(0.42, 0.3, -0.86).normalize();
    this.shared = {
      uTime: { value: 0 },
      uFog: { value: new THREE.Color(0.1, 0.07, 0.16) },
      uFogDensity: { value: 0.0034 },
      uHorizon: { value: new THREE.Color(0.3, 0.14, 0.24) },
      uMoonDir: { value: this.moonDir },
      uLed: { value: new THREE.Color(1, 0.3, 0.7) },
      uLedA: { value: new THREE.Color(1.0, 0.25, 0.65) },
      uLedB: { value: new THREE.Color(0.35, 0.45, 1.0) },
      uPx: { value: this.px },
    };

    this.posCurve = new THREE.CatmullRomCurve3(STATIONS.map((s) => new THREE.Vector3(...s.pos)), false, "centripetal");
    this.lookCurve = new THREE.CatmullRomCurve3(STATIONS.map((s) => new THREE.Vector3(...s.look)), false, "centripetal");
    this.tmpPos = new THREE.Vector3();
    this.tmpLook = new THREE.Vector3();
    this.fwd = new THREE.Vector3();

    this.lots = new Map();
    this.buildSky();
    this.buildGround();
    this.buildWater();
    this.buildIslands();
    this.buildBuildings();
    this.buildTower();
    this.buildDome();
    this.buildGardiner();
    this.buildTraffic();
    this.buildStreetcars();
    this.buildSkyLights();

    this.composer = new EffectComposer(r);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.72, 0.5, 0.74);
    this.composer.addPass(this.bloom);

    if (minimap) { this.mini = minimap; this.miniCtx = minimap.getContext("2d"); }

    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.tick = this.tick.bind(this);
    this.raf = requestAnimationFrame(this.tick);
  }

  // ---------- pieces of the city ----------
  buildSky() {
    const m = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false,
      uniforms: { uTop: { value: new THREE.Color(0.012, 0.016, 0.05) }, uMid: { value: new THREE.Color(0.05, 0.04, 0.12) }, uHorizon: this.shared.uHorizon, uMoonDir: this.shared.uMoonDir },
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), m);
    this.scene.add(this.sky);
    const n = 600, pos = [], col = [], blink = [], size = [];
    for (let i = 0; i < n; i++) {
      const u = rand() * Math.PI * 2, y = 0.12 + rand() * 0.88, rr = Math.sqrt(1 - y * y);
      pos.push(Math.cos(u) * rr * 1000, y * 1000, Math.sin(u) * rr * 1000);
      const b = 0.25 + rand() * 0.5;
      col.push(b, b, b * 1.1); blink.push(0); size.push(18 + rand() * 30);
    }
    this.stars = this.makeStaticLights(pos, col, blink, size);
    this.stars.material.depthWrite = false;
  }

  buildGround() {
    const g = new THREE.PlaneGeometry(900, 520, 1, 1);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -262);
    this.scene.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: SIMPLE_VERT, fragmentShader: GROUND_FRAG, uniforms: this.shared })));
  }

  buildWater() {
    const g = new THREE.PlaneGeometry(1400, 700, 1, 1);
    g.rotateX(-Math.PI / 2);
    g.translate(0, -0.3, 348);
    this.scene.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: SIMPLE_VERT, fragmentShader: WATER_FRAG, uniforms: this.shared })));
  }

  buildIslands() {
    const land = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.018, 0.03, 0.03) });
    const islands = [[-104, 62, 42, 13], [-44, 72, 46, 16], [26, 68, 40, 12], [84, 58, 22, 9]];
    this.islands = islands;
    const treeGeo = new THREE.IcosahedronGeometry(1.7, 0);
    const trees = new THREE.InstancedMesh(treeGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.012, 0.022, 0.02) }), 420);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    let k = 0;
    const lp = [], lc = [], lb = [], ls = [];
    islands.forEach(([x, z, rx, rz], idx) => {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 40), land);
      disc.scale.set(rx, 1.2, rz);
      disc.position.set(x, 0, z);
      this.scene.add(disc);
      for (let i = 0; i < 105 && k < 420; i++) {
        const a = rand() * Math.PI * 2, rr = Math.sqrt(rand()) * 0.85;
        const tx = x + Math.cos(a) * rx * rr, tz = z + Math.sin(a) * rz * rr;
        if (idx === 0 && Math.abs(tz - z) < 3) continue; // keep the island airport runway clear
        if (rand() < 0.35) continue;
        const s = 0.5 + rand() * 1.1;
        m4.compose(p.set(tx, 0.6 + 1.9 * s, tz), q, sc.set(s * (0.9 + rand() * 0.5), s * (1.1 + rand() * 0.6), s));
        trees.setMatrixAt(k++, m4);
      }
      for (let i = 0; i < 6; i++) { lp.push(x + (rand() - 0.5) * rx, 1.4, z + (rand() - 0.5) * rz); lc.push(1.0, 0.75, 0.45); lb.push(0); ls.push(10); }
    });
    trees.count = k;
    this.scene.add(trees);
    for (let x = -136; x <= -72; x += 3) { lp.push(x, 0.9, 60.5, x, 0.9, 63.5); lc.push(0.6, 0.8, 1.0, 0.6, 0.8, 1.0); lb.push(0, 0); ls.push(7, 7); }
    this.makeStaticLights(lp, lc, lb, ls);
  }

  addLot(x0, x1, z0, z1, h) {
    const key = `${Math.floor(x0 / PITCH)},${Math.floor(z0 / PITCH)}`;
    if (!this.lots.has(key)) this.lots.set(key, []);
    this.lots.get(key).push({ x0, x1, z0, z1, h });
  }

  heightAt(x, z) {
    let h = 0;
    const list = this.lots.get(`${Math.floor(x / PITCH)},${Math.floor(z / PITCH)}`);
    if (list) for (const l of list) if (x > l.x0 - 1 && x < l.x1 + 1 && z > l.z0 - 1 && z < l.z1 + 1) h = Math.max(h, l.h);
    if (Math.hypot(x - CN.x, z - CN.z) < 8) h = Math.max(h, 114);
    if (Math.hypot(x - DOME.x, z - DOME.z) < 15) h = Math.max(h, 12);
    return h;
  }

  buildBuildings() {
    const boxes = [];
    const tints = [[0.05, 0.06, 0.1], [0.07, 0.07, 0.09], [0.035, 0.065, 0.09], [0.09, 0.065, 0.075], [0.06, 0.07, 0.08]];
    const crowns = [[0, 0, 0], [0.9, 0.95, 1.1], [0.2, 0.85, 1.1], [1.1, 0.3, 0.7], [1.1, 0.75, 0.3]];
    const push = (x, z, w, d, h, tint, lit, crown, y = 0) => {
      boxes.push({ x, z, w, d, h, y, tint, lit, crown });
      this.addLot(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y + h);
    };
    for (let i = CITY.x0 / PITCH; i < CITY.x1 / PITCH; i++) {
      for (let j = CITY.z0 / PITCH; j < CITY.z1 / PITCH; j++) {
        const bx0 = i * PITCH + HALF_STREET, bx1 = (i + 1) * PITCH - HALF_STREET;
        const bz0 = j * PITCH + HALF_STREET, bz1 = (j + 1) * PITCH - HALF_STREET;
        const cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2;
        if (isRailLands(cx, cz) || isPark(i, j)) continue;
        const d = Math.hypot(cx - CORE.x, (cz - CORE.z) * 1.15);
        const core = Math.exp(-(d * d) / (2 * 40 * 40));
        const water = cz > -40;
        const split = rand();
        const lots = split < 0.3 ? [[bx0, bx1, bz0, bz1]]
          : split < 0.6 ? [[bx0, cx, bz0, bz1], [cx, bx1, bz0, bz1]]
          : split < 0.75 ? [[bx0, bx1, bz0, cz], [bx0, bx1, cz, bz1]]
          : [[bx0, cx, bz0, cz], [cx, bx1, bz0, cz], [bx0, cx, cz, bz1], [cx, bx1, cz, bz1]];
        for (const [x0, x1, z0, z1] of lots) {
          const inset = water ? 1.6 + rand() * 1.2 : 0.4 + rand() * 0.6;
          const w = x1 - x0 - inset * 2, dd = z1 - z0 - inset * 2;
          if (w < 2.5 || dd < 2.5) continue;
          let h = water ? 16 + rand() * 30 : 4 + rand() * 9 + core * (18 + rand() * 40);
          if (rand() < 0.07 * core) h += 12;
          h = Math.min(h, 60);
          const tint = tints[Math.floor(rand() * tints.length)];
          const lit = 0.3 + rand() * 0.35 + core * 0.15;
          const crown = h > 28 && rand() < 0.65 ? crowns[1 + Math.floor(rand() * 4)] : crowns[0];
          const x = (x0 + x1) / 2, z = (z0 + z1) / 2;
          push(x, z, w, dd, h, tint, lit, crown);
          if (h > 30 && rand() < 0.45) push(x, z, w * 0.6, dd * 0.6, 3 + rand() * 6, tint, lit, crown, h);
        }
      }
    }
    // two landmarks in the core: a tall white tower and a red granite one with a stepped crown
    push(24, -66.5, 9, 9, 62, [0.13, 0.13, 0.15], 0.55, [1.0, 1.0, 1.1]);
    push(41, -63.5, 8.5, 8.5, 56, [0.17, 0.045, 0.05], 0.5, [1.1, 0.3, 0.25]);
    push(41, -63.5, 5, 5, 5, [0.17, 0.045, 0.05], 0.5, [1.1, 0.3, 0.25], 56);
    this.towers = boxes.filter((b) => b.y + b.h > 40);

    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);
    const n = boxes.length;
    const seed = new Float32Array(n), tint = new Float32Array(n * 3), lit = new Float32Array(n), crown = new Float32Array(n * 3);
    const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ vertexShader: BUILDING_VERT, fragmentShader: BUILDING_FRAG, uniforms: this.shared }), n);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    boxes.forEach((b, i) => {
      m4.compose(p.set(b.x, b.y, b.z), q, sc.set(b.w, b.h, b.d));
      mesh.setMatrixAt(i, m4);
      seed[i] = rand(); lit[i] = b.lit;
      tint.set(b.tint, i * 3); crown.set(b.crown, i * 3);
    });
    geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 1));
    geo.setAttribute("aTint", new THREE.InstancedBufferAttribute(tint, 3));
    geo.setAttribute("aLit", new THREE.InstancedBufferAttribute(lit, 1));
    geo.setAttribute("aCrown", new THREE.InstancedBufferAttribute(crown, 3));
    this.scene.add(mesh);

    // neon signs on a few rooftops, aircraft lights on the tallest
    const signs = boxes.filter((b) => b.y === 0 && b.h > 10 && b.h < 34 && b.w > 4).filter(() => rand() < 0.22);
    const signMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ fog: true }), signs.length);
    const neon = [[1.6, 0.35, 0.9], [0.3, 1.3, 1.6], [1.6, 1.0, 0.35], [1.4, 0.3, 0.3]];
    signs.forEach((b, i) => {
      const along = rand() < 0.5;
      const w = Math.min(along ? b.w : b.d, 3 + rand() * 4);
      m4.compose(p.set(b.x + (along ? 0 : b.w / 2 + 0.1), b.h + 0.9, b.z + (along ? b.d / 2 + 0.1 : 0)), q, sc.set(along ? w : 0.2, 1.1, along ? 0.2 : w));
      signMesh.setMatrixAt(i, m4);
      signMesh.setColorAt(i, new THREE.Color(...neon[i % neon.length]));
    });
    this.scene.add(signMesh);
    const ap = [], ac = [], ab = [], as = [];
    this.towers.forEach((b) => { ap.push(b.x, b.y + b.h + 0.6, b.z); ac.push(1.6, 0.15, 0.1); ab.push(rand()); as.push(10); });
    this.makeStaticLights(ap, ac, ab, as);
  }

  buildTower() {
    const mat = new THREE.ShaderMaterial({ vertexShader: SIMPLE_VERT, fragmentShader: TOWER_FRAG, uniforms: this.shared });
    const warm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 0.95, 0.6) });
    const g = new THREE.Group();
    const add = (geo, y, m = mat) => { const mesh = new THREE.Mesh(geo, m); mesh.position.y = y; g.add(mesh); };
    add(new THREE.CylinderGeometry(1.6, 4.4, 66, 6), 33);
    add(new THREE.CylinderGeometry(6.7, 2.0, 4, 32), 63.5);
    add(new THREE.CylinderGeometry(6.9, 6.9, 2.6, 32), 66.8);
    add(new THREE.CylinderGeometry(6.95, 6.95, 0.7, 32, 1, true), 67.0, warm);
    add(new THREE.CylinderGeometry(4.4, 6.9, 2.2, 32), 69.2);
    add(new THREE.CylinderGeometry(1.15, 1.45, 18, 12), 79.2);
    add(new THREE.CylinderGeometry(2.3, 2.3, 1.6, 24), 89);
    add(new THREE.CylinderGeometry(2.35, 2.35, 0.4, 24, 1, true), 89.2, warm);
    add(new THREE.CylinderGeometry(0.16, 0.5, 23, 8), 101.3);
    g.position.set(CN.x, 0, CN.z);
    this.scene.add(g);
    this.makeStaticLights([CN.x, 113, CN.z, CN.x, 104, CN.z, CN.x, 95, CN.z], [2, 0.15, 0.1, 2, 0.15, 0.1, 2, 0.15, 0.1], [0.1, 0.4, 0.7], [16, 12, 12]);
  }

  buildDome() {
    const dark = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.08, 0.085, 0.11) });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 5, 48, 1, true), dark);
    wall.position.set(DOME.x, 2.5, DOME.z);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(13, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.14, 0.15, 0.19) }));
    dome.scale.set(1, 0.5, 1);
    dome.position.set(DOME.x, 5, DOME.z);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(13, 0.22, 6, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 1.25, 1.4) }));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(DOME.x, 5, DOME.z);
    const ribs = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(13, 0.1, 4, 48, Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.55, 0.7) }));
      rib.rotation.y = (k / 4) * Math.PI;
      ribs.add(rib);
    }
    ribs.scale.set(1, 0.5, 1);
    ribs.position.set(DOME.x, 5, DOME.z);
    this.scene.add(wall, dome, ring, ribs);
  }

  buildGardiner() {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(620, 0.8, 7), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.05, 0.07) }));
    deck.position.set(0, 6, -10);
    this.scene.add(deck);
    const pillars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 6, 1.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.04, 0.04, 0.055) }), 52);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 52; i++) { m4.makeTranslation(-306 + i * 12, 3, -10); pillars.setMatrixAt(i, m4); }
    this.scene.add(pillars);
    const lp = [], lc = [], lb = [], ls = [];
    for (let x = -300; x <= 300; x += 9) { lp.push(x, 8.2, -13.4, x, 8.2, -6.6); lc.push(1.1, 0.7, 0.35, 1.1, 0.7, 0.35); lb.push(0, 0); ls.push(9, 9); }
    this.makeStaticLights(lp, lc, lb, ls);
  }

  buildTraffic() {
    const cars = [];
    const head = [1.6, 1.5, 1.3], tail = [1.7, 0.15, 0.1];
    const lane = (axis, line, y, lo, hi, count, speed) => {
      for (const dir of [1, -1]) {
        for (let k = 0; k < count; k++) {
          cars.push({ axis, line: line + dir * (axis === 0 ? 1.2 : 1.2), y, lo, len: hi - lo, phase: rand() * (hi - lo), dir, speed: speed * (0.7 + rand() * 0.6), color: dir > 0 ? head : tail });
        }
      }
    };
    const dens = this.mobile ? 0.6 : 1;
    for (let j = CITY.z0 / PITCH; j <= CITY.z1 / PITCH; j++) {
      const z = j * PITCH;
      lane(0, z, 0.45, z > -48 ? -16 : CITY.x0, CITY.x1, Math.round(26 * dens), 6);
    }
    for (let i = CITY.x0 / PITCH; i <= CITY.x1 / PITCH; i++) {
      const x = i * PITCH;
      lane(1, x, 0.45, CITY.z0, x > -84 && x < -16 ? -48 : -6, Math.round(18 * dens), 6);
    }
    lane(0, -10, 6.7, -300, 300, Math.round(130 * dens), 14);
    lane(0, -4.5, 0.45, -300, 300, Math.round(60 * dens), 8);

    const n = cars.length;
    const pos = new Float32Array(n * 3), car = new Float32Array(n * 4), range = new Float32Array(n * 3), color = new Float32Array(n * 3);
    cars.forEach((c, i) => {
      // position.x / position.z carry the fixed cross-street coordinate
      pos.set(c.axis === 0 ? [0, 0, c.line] : [c.line, 0, 0], i * 3);
      car.set([c.axis, c.y, c.dir, c.speed], i * 4);
      range.set([c.lo, c.len, c.phase], i * 3);
      color.set(c.color, i * 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aCar", new THREE.BufferAttribute(car, 4));
    g.setAttribute("aRange", new THREE.BufferAttribute(range, 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(color, 3));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      vertexShader: LIGHTS_VERT, fragmentShader: GLOW_FRAG, uniforms: this.shared,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    pts.frustumCulled = false;
    this.scene.add(pts);
  }

  buildStreetcars() {
    this.streetcars = [];
    const body = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.05, 0.04) });
    const glass = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 0.9, 0.6) });
    const routes = [[-48, 1], [-48, -1], [-64, 1], [-64, -1], [-80, 1], [-80, -1]];
    routes.forEach(([z, dir], i) => {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.BoxGeometry(8, 2.2, 1.9), body);
      b.position.y = 1.3;
      const w = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.6, 1.95), glass);
      w.position.y = 1.65;
      g.add(b, w);
      g.position.set(0, 0, z + dir * 0.9);
      this.scene.add(g);
      this.streetcars.push({ g, dir, phase: i * 61 + rand() * 40 });
    });
  }

  buildSkyLights() {
    // a plane on approach to the island airport
    this.plane = this.makeStaticLights([0, 0, 0, 0, 0, 0, 0, 0, 0], [1.6, 1.6, 1.6, 1.6, 0.2, 0.2, 0.2, 1.6, 0.4], [0.2, 0, 0], [16, 9, 9]);
    this.plane.frustumCulled = false;
  }

  makeStaticLights(pos, col, blink, size) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(new Float32Array(col), 3));
    g.setAttribute("aBlink", new THREE.BufferAttribute(new Float32Array(blink), 1));
    g.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(size), 1));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      vertexShader: STATIC_LIGHTS_VERT, fragmentShader: GLOW_FRAG, uniforms: this.shared,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.scene.add(pts);
    return pts;
  }

  // ---------- running ----------
  setProgress(t) {
    this.target = Math.max(0, Math.min(STATIONS.length - 1, t));
    if (!this.started) { this.started = true; this.t = this.target; }
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.px);
    this.composer.setSize(w, h);
    this.bloom.resolution.set(w / 2, h / 2);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.8 ? 64 : 50;
    this.camera.updateProjectionMatrix();
  }

  tick(now) {
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (!this.reduced) this.time += dt;
    this.t = this.snap ? this.target : this.t + (this.target - this.t) * (1 - Math.exp(-dt * (this.reduced ? 12 : 3)));
    const N = STATIONS.length - 1, s = this.shared, k = this.time;

    this.posCurve.getPoint(this.t / N, this.tmpPos);
    this.lookCurve.getPoint(this.t / N, this.tmpLook);
    if (!this.reduced) { this.tmpPos.x += Math.sin(k * 0.2) * 0.6; this.tmpPos.y += Math.sin(k * 0.31) * 0.35; }
    const need = this.heightAt(this.tmpPos.x, this.tmpPos.z) + 3;
    this.lift = this.snap ? Math.max(0, need - this.tmpPos.y) : this.lift + (Math.max(0, need - this.tmpPos.y) - this.lift) * (1 - Math.exp(-dt * 8));
    this.tmpPos.y += this.lift;
    this.camera.position.copy(this.tmpPos);
    this.camera.lookAt(this.tmpLook);

    s.uTime.value = k;
    const aerial = Math.max(0, 1 - Math.abs(this.t - 4) * 1.2);
    s.uFogDensity.value = 0.0034 - 0.0018 * aerial;
    this.scene.fog.density = s.uFogDensity.value;
    s.uLed.value.copy(s.uLedA.value).lerp(s.uLedB.value, 0.5 + 0.5 * Math.sin(k * 0.8 - 6));
    this.sky.position.copy(this.camera.position);
    this.stars.position.copy(this.camera.position);

    for (const c of this.streetcars) {
      const span = 230;
      c.g.position.x = -96 + ((c.phase + k * 4.5 * c.dir) % span + span) % span;
    }
    const pa = this.plane.geometry.attributes.position, u = (k * 0.012) % 1;
    const px = 260 - u * 420, py = 70 - u * 62, pz = -60 + u * 120;
    pa.setXYZ(0, px, py, pz); pa.setXYZ(1, px - 1.5, py, pz + 0.6); pa.setXYZ(2, px + 1.5, py, pz - 0.6);
    pa.needsUpdate = true;

    this.composer.render();
    if (this.mini && this.frame++ % 2 === 0) this.drawMinimap();
  }

  drawMinimap() {
    const c = this.mini, g = this.miniCtx, S = c.width, R = S / 2, sc = R / 210;
    const cam = this.camera.position;
    this.camera.getWorldDirection(this.fwd);
    const ang = -Math.PI / 2 - Math.atan2(this.fwd.z, this.fwd.x);
    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath(); g.arc(R, R, R - 2, 0, Math.PI * 2); g.clip();
    g.fillStyle = "#121428"; g.fillRect(0, 0, S, S);
    g.translate(R, R); g.rotate(ang); g.scale(sc, sc); g.translate(-cam.x, -cam.z);
    g.fillStyle = "#1c3f78"; g.fillRect(-600, -2, 1200, 600);
    g.fillStyle = "#16243a";
    for (const [x, z, rx, rz] of this.islands) { g.beginPath(); g.ellipse(x, z, rx, rz, 0, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = "rgba(255,255,255,0.22)"; g.lineWidth = 3.2;
    g.beginPath();
    for (let x = CITY.x0; x <= CITY.x1; x += PITCH) { g.moveTo(x, CITY.z0); g.lineTo(x, x > -84 && x < -16 ? -48 : -6); }
    for (let z = CITY.z0; z <= CITY.z1; z += PITCH) { g.moveTo(z > -48 ? -16 : CITY.x0, z); g.lineTo(CITY.x1, z); }
    g.stroke();
    g.strokeStyle = "rgba(255,190,90,0.7)"; g.lineWidth = 3;
    g.beginPath(); g.moveTo(-600, -10); g.lineTo(600, -10); g.stroke();
    g.fillStyle = "#ff4f9a"; g.beginPath(); g.arc(CN.x, CN.z, 4.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(200,210,255,0.6)"; g.beginPath(); g.arc(DOME.x, DOME.z, 9, 0, Math.PI * 2); g.fill();
    g.restore();
    g.fillStyle = "#fff";
    g.beginPath(); g.moveTo(R, R - 9 * (S / 150)); g.lineTo(R + 6 * (S / 150), R + 7 * (S / 150)); g.lineTo(R, R + 3 * (S / 150)); g.lineTo(R - 6 * (S / 150), R + 7 * (S / 150)); g.closePath(); g.fill();
    // north marker on the rim
    const na = ang - Math.PI / 2;
    g.fillStyle = "#fff"; g.font = `600 ${Math.round(S * 0.085)}px system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("N", R + Math.cos(na) * (R - S * 0.08), R + Math.sin(na) * (R - S * 0.08));
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.composer.dispose?.();
    this.renderer.dispose();
  }
}
