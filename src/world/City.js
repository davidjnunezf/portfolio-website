import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { MapControls } from "three/examples/jsm/controls/MapControls.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import cityUrl from "./toronto-city.json?url";
import { LANDMARKS } from "./landmarks";
import { FLAIR } from "./flair";
import META from "./toronto-meta.json";
import { makeStreetNames, drawMinimapStreetNames } from "./streetNames";
import { STREET_LABELS } from "./streets";
import {
  LOOKS, FINISH_FRAG, SIMPLE_VERT, BUILDING_MERGED_VERT, BUILDING_FRAG, GROUND_FRAG, ROAD_VERT, ROAD_FRAG,
  WATER_FRAG, SKY_VERT, SKY_FRAG, TOWER_FRAG, GLOW_FRAG, PRECIP_VERT, PRECIP_FRAG, STATIC_LIGHTS_VERT,
} from "./shaders";

export { LOOKS, RENDERS } from "./shaders";

/* Downtown Toronto at night, built from real OpenStreetMap footprints, heights and streets
   (1 unit = 5 m, rotated so the street grid runs along the axes). The camera flies through it as the page scrolls. */
THREE.ColorManagement.enabled = false;

let s0 = 20261209;
const rand = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const CN = { x: 0, z: 0 };
const DOME = { x: META.dome[0], z: META.dome[1], r: META.dome[2] };
const [BX0, BX1, BZ0, BZ1] = META.bounds;
const GARDINER_Y = 2.6;
const ROAD_WIDTH = [4.4, 3.2, 2.8, 2.2, 1.6];
const shoreAt = (x) => {
  const s = META.shore;
  if (x <= s[0][0]) return s[0][1];
  for (let i = 1; i < s.length; i++) if (x <= s[i][0]) { const [x0, z0] = s[i - 1], [x1, z1] = s[i]; return z0 + ((z1 - z0) * (x - x0)) / (x1 - x0); }
  return s[s.length - 1][1];
};

// ---------- camera stops, one per page section ----------
const STATIONS = [
  { pos: [40, 26, 300], look: [62, 44, -60], fov: 38 }, // home: the skyline from the lake, past the islands
  { pos: [44, 76, 54], look: [-4, 69, -22], fov: 50 }, // about: up beside the CN Tower's pod
  { pos: [165, 105, 22], look: [122, 22, -118], fov: 50 }, // what I do: over the Financial District
  { pos: [330, 6.4, 13], look: [0, 40, 6], fov: 48 }, // experience: along the Gardiner toward the tower
  { pos: [105, 300, -55], look: [105, 0, -72], fov: 50 }, // work: the map view
  { pos: [245, 74, -12], look: [112, 54, -160], fov: 50 }, // toolkit: across the rooftops after hours
  { pos: [-130, 12, 255], look: [40, 42, -40], fov: 40 }, // contact: back across the water from the islands
];
const ISLANDS = [[-205, 96, 44, 20], [-95, 178, 70, 22], [32, 192, 82, 24], [152, 176, 56, 18], [232, 160, 30, 12]];
const onIsland = (x, z) => ISLANDS.some(([ix, iz, rx, rz]) => ((x - ix) / rx) ** 2 + ((z - iz) / rz) ** 2 < 1);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------- explore mode: named places (map pins, fly-to buttons, HUD district names) ----------
// at: map position, y: pin height (default: just above the rooftops), focus: height to look at, dist/el: camera distance and elevation.
export const PLACES = [
  { id: "cn", name: "CN Tower", at: [0, 0], y: 116, focus: 52, dist: 190, el: 0.2 },
  { id: "financial", name: "Financial District", at: [132, -84], focus: 30, dist: 210, el: 0.48 },
  { id: "scotia", name: "Scotia Plaza", note: "Scotiabank", at: [159.3, -113], focus: 42, dist: 150, el: 0.4 },
  { id: "fcp", name: "First Canadian Place", at: [121.7, -107.2], focus: 35, dist: 160, el: 0.32 },
  { id: "td", name: "TD Centre", at: [117, -77], focus: 22, dist: 150, el: 0.38 },
  { id: "rbp", name: "Royal Bank Plaza", at: [133.5, -53], focus: 16, dist: 120, el: 0.3 },
  { id: "union", name: "Union Station", at: [116.4, -27], y: 7, focus: 4, dist: 95, el: 0.55 },
  { id: "arena", name: "Scotiabank Arena", at: [129, 16.5], focus: 4, dist: 100, el: 0.5 },
  { id: "dome", name: "Rogers Centre", at: [-38.1, 6.7], y: 23, focus: 8, dist: 125, el: 0.5 },
  { id: "entertainment", name: "Entertainment District", at: [-28, -101], focus: 10, dist: 170, el: 0.45 },
  { id: "hall", name: "City Hall", at: [114, -217], focus: 5, dist: 120, el: 0.55 },
  { id: "sign", name: "TORONTO sign", at: [115.5, -194.3], y: 3, focus: 1, dist: 30, el: 0.3, far: 200 }, // small: only pinned up close
  { id: "yonge", name: "Yonge–Dundas", at: [191, -256], focus: 5, dist: 110, el: 0.8 },
  { id: "market", name: "St. Lawrence Market", at: [277, -60], focus: 3, dist: 110, el: 0.55 },
  { id: "harbour", name: "Harbourfront", at: [60, 104], y: 6, focus: 2, dist: 160, el: 0.4 },
  { id: "ferry", name: "Jack Layton Ferry Terminal", at: [163, 117], y: 4, focus: 1, dist: 110, el: 0.4 },
  { id: "airport", name: "Billy Bishop Airport", at: [-205, 92], y: 4, focus: 1, dist: 170, el: 0.4 },
  { id: "islands", name: "Toronto Islands", at: [-40, 180], y: 4, focus: 0, dist: 300, el: 0.36 },
  // positions from each building's OpenStreetMap footprint, cross-checked with its published coordinates
  { id: "royalyork", name: "Royal York", at: [103, -47], focus: 12, dist: 115, el: 0.32 },
  { id: "oldhall", name: "Old City Hall", at: [145, -189], focus: 6, dist: 115, el: 0.9 },
  { id: "flatiron", name: "Flatiron Building", at: [234, -65], y: 7, focus: 2, dist: 66, el: 0.5 },
  { id: "roythomson", name: "Roy Thomson Hall", at: [36, -83], focus: 2, dist: 105, el: 0.95 },
  { id: "ripleys", name: "Ripley's Aquarium", at: [15, 6], y: 8, focus: 2, dist: 95, el: 0.75 },
];
const OVERVIEW = { pos: [178, 210, 250], look: [88, 0, -58] };
const OVERVIEW_TALL = { pos: [150, 270, 330], look: [55, 0, -45] }; // phones: pull back so the tower and the core both fit
const MOVE_KEYS = new Set(["w", "a", "s", "d", "q", "e", "arrowup", "arrowdown", "arrowleft", "arrowright", "=", "+", "-", "_"]);
const TOUR_DWELL = 6.5; // seconds the guided tour lingers at each stop

export default class City {
  constructor(canvas, { reducedMotion = false, minimap = null, labels = null, onInfo = null, look = "neon", render = "hd" } = {}) {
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
    this.px = Math.min(window.devicePixelRatio || 1, this.mobile ? 1.5 : 2);

    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }));
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.setPixelRatio(this.px);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.3, 3000);
    this.scene.fog = new THREE.FogExp2(0x1a1230, 0.0012);

    this.moonDir = new THREE.Vector3(0.42, 0.3, -0.86).normalize();
    this.shared = {
      uTime: { value: 0 },
      uFog: { value: new THREE.Color() },
      uFogDensity: { value: 0.0012 },
      uHorizon: { value: new THREE.Color() },
      uMoonDir: { value: this.moonDir },
      uLed: { value: new THREE.Color(1, 0.3, 0.7) },
      uLedA: { value: new THREE.Color() },
      uLedB: { value: new THREE.Color() },
      uPx: { value: this.px },
      uWin: { value: 1 },
      uSnow: { value: 0 },
      uWet: { value: 0 },
      uShadow: { value: null },
      uShadowMat: { value: new THREE.Matrix4() },
      uShadowOn: { value: 0 },
      uTowerCenter: { value: new THREE.Vector3(CN.x, 0, CN.z) },
      uAO: { value: null },
      uAOBox: { value: new THREE.Vector4() },
      uCity: { value: new THREE.Vector4(BX0, BX1, BZ0, BZ1) },
    };

    this.posCurve = new THREE.CatmullRomCurve3(STATIONS.map((s) => new THREE.Vector3(...s.pos)), false, "centripetal");
    this.lookCurve = new THREE.CatmullRomCurve3(STATIONS.map((s) => new THREE.Vector3(...s.look)), false, "centripetal");
    this.tmpPos = new THREE.Vector3();
    this.tmpLook = new THREE.Vector3();
    this.fwd = new THREE.Vector3();
    this.cars = [];
    // explore mode state
    this.mode = "scroll"; // "scroll" | "explore" | "leaving"
    this.now = 0;
    this.sPos = new THREE.Vector3();
    this.sLook = new THREE.Vector3();
    this.sFov = 50;
    this.curLook = new THREE.Vector3(...STATIONS[0].look);
    this.keys = new Set();
    this.fast = false;
    this.onInfo = onInfo;
    this.info = {};
    this.infoAt = 0;
    this.v1 = new THREE.Vector3();
    this.v2 = new THREE.Vector3();
    this.chasePos = new THREE.Vector3();
    this.chaseLook = new THREE.Vector3();
    this.places = PLACES.map((p) => ({ ...p, pos: new THREE.Vector3(p.at[0], p.y ?? 12, p.at[1]), w: p.name.length * 7.5 + 34 }));
    if (labels) this.buildLabels(labels);
    this.onKey = this.onKey.bind(this);
    this.onBlur = () => this.keys.clear();

    this.buildSky();
    this.buildWater();
    this.buildLand();
    this.buildIslands();
    this.buildTower();
    this.buildDome();
    this.buildSkyLights();
    this.buildPrecip();

    this.lite = /[?&]lite\b/.test(window.location.search); // screenshot mode for slow software renderers
    this.basePx = this.px;
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.72, 0.5, 0.74);
    this.finish = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 }, uMode: { value: 0 }, uPixel: { value: 5 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: FINISH_FRAG,
    });
    const params = new URLSearchParams(window.location.search);
    this.setRender(params.get("render") || render, false);
    this.setLook(params.get("look") || look);

    if (minimap) { this.mini = minimap; this.miniCtx = minimap.getContext("2d"); this.setRender(this.renderMode, false); }

    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.tick = this.tick.bind(this);
    this.raf = requestAnimationFrame(this.tick);
    this.ready = this.load().catch((err) => console.error("Could not build the city", err));
  }

  // ---------- data ----------
  async load() {
    const { data } = await (await fetch(cityUrl)).json();
    const bin = atob(data), bytes = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
    const a = new Int16Array(bytes.buffer);
    let i = 0;
    const take = () => a[i++];
    const poly = (n) => { const p = new Float32Array(n * 2); for (let k = 0; k < n * 2; k++) p[k] = take() / 10; return p; };
    const blds = [];
    for (let n = take(); n > 0; n--) {
      const count = take(), top = take() / 10, base = take() / 10, style = take();
      const raw = [take() / 1000, take() / 1000, take() / 1000], lit = take() / 100, crown = take();
      // OpenStreetMap colours are daytime brick and stone; pull them toward a cool night grey
      const lum = raw[0] * 0.3 + raw[1] * 0.59 + raw[2] * 0.11;
      const tint = style === 5 ? raw : raw.map((c, k) => (lum + (c - lum) * 0.4) * 0.85 + [0.0, 0.004, 0.012][k]);
      blds.push({ pts: poly(count), top, base, style, tint, lit, crown });
    }
    const roads = [];
    for (let n = take(); n > 0; n--) { const type = take(), count = take(); roads.push({ type, pts: poly(count) }); }
    const rails = [];
    for (let n = take(); n > 0; n--) rails.push(poly(take()));
    this.roads = roads;
    this.rails = rails;

    // hand-built landmarks replace the OpenStreetMap blocks they cover
    const kit = (this.kit = this.makeKit());
    const clear = LANDMARKS.flatMap((L) => L.clear || []);
    const centre = (p) => { let x = 0, z = 0; for (let k = 0; k < p.length; k += 2) { x += p[k]; z += p[k + 1]; } return [(x * 2) / p.length, (z * 2) / p.length]; };
    const kept = blds.filter((b) => { if (!clear.length) return true; const [x, z] = centre(b.pts); return !clear.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r); });
    for (const L of LANDMARKS) for (const b of L.buildings?.(kit) || []) kept.push({ crown: 0, lit: 0.5, parapet: 0, tint: [0.3, 0.3, 0.32], style: 0, base: 0, ...b, custom: true });
    blds.length = 0;
    blds.push(...kept);

    const steps = [
      ["buildings", () => this.buildBuildings(blds)], ["ao", () => this.buildAO(blds)], ["roads", () => this.buildRoads(roads)],
      ["furniture", () => this.buildStreetFurniture(roads)], ["traffic", () => this.buildTraffic(roads)], ["streetcars", () => this.buildStreetcars()],
      ["shadows", () => this.buildShadows()], ["minimap", () => this.buildMinimapPaths()],
    ];
    for (const [, fn] of steps) fn();
    this.animated = [];
    for (const L of [...LANDMARKS, ...FLAIR]) {
      const obj = L.extras?.(kit) ?? L.build?.(kit);
      if (obj) this.scene.add(obj);
      if (L.update) this.animated.push(L);
    }
    // map pins float just above the tallest roof around them
    for (const p of this.places) {
      if (p.y != null) continue;
      let h = 0;
      for (let dz = -8; dz <= 8; dz += 4) for (let dx = -8; dx <= 8; dx += 4) h = Math.max(h, this.heightAt(p.at[0] + dx, p.at[1] + dz));
      p.pos.y = h + 5;
    }
    this.loaded = true;
  }

  // ---------- sky, water, land ----------
  buildSky() {
    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false,
      uniforms: { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHorizon: this.shared.uHorizon, uMoonDir: this.shared.uMoonDir, uMoon: { value: 1 }, uGlow: { value: new THREE.Color() } },
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 16), this.skyMat);
    this.scene.add(this.sky);
    const pos = [], col = [], blink = [], size = [];
    for (let i = 0; i < 700; i++) {
      const u = rand() * Math.PI * 2, y = 0.12 + rand() * 0.88, rr = Math.sqrt(1 - y * y);
      pos.push(Math.cos(u) * rr * 2000, y * 2000, Math.sin(u) * rr * 2000);
      const b = 0.25 + rand() * 0.5;
      col.push(b, b, b * 1.1); blink.push(0); size.push(40 + rand() * 60);
    }
    this.stars = this.makeStaticLights(pos, col, blink, size);
    this.stars.material.depthWrite = false;
  }

  buildWater() {
    const g = new THREE.PlaneGeometry(6000, 6000, 1, 1).rotateX(-Math.PI / 2).translate(0, -0.3, 0);
    this.scene.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: SIMPLE_VERT, fragmentShader: WATER_FRAG, uniforms: this.shared })));
  }

  buildLand() {
    // mainland north of the real shoreline
    const shape = new THREE.Shape();
    shape.moveTo(-3000, 3000);
    shape.lineTo(-3000, -shoreAt(-3000));
    for (const [x, z] of META.shore) shape.lineTo(x, -z);
    shape.lineTo(3000, -shoreAt(3000));
    shape.lineTo(3000, 3000);
    const g = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
    this.landMesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: SIMPLE_VERT, fragmentShader: GROUND_FRAG, uniforms: this.shared }));
    this.scene.add(this.landMesh);
  }

  buildIslands() {
    this.landMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.018, 0.03, 0.03) });
    this.treeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.012, 0.022, 0.02) });
    const trees = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.2, 2), this.treeMat, 1400);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    let k = 0;
    const lp = [], lc = [], lb = [], ls = [];
    ISLANDS.forEach(([x, z, rx, rz], idx) => {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64), this.landMat);
      disc.scale.set(rx, 1.0, rz);
      disc.position.set(x, 0.2, z);
      this.scene.add(disc);
      for (let n = 0; n < 300 && k < 1400; n++) {
        const a = rand() * Math.PI * 2, rr = Math.sqrt(rand()) * 0.88;
        const tx = x + Math.cos(a) * rx * rr, tz = z + Math.sin(a) * rz * rr;
        if (idx === 0 && Math.abs(tz - z) < 5) continue; // keep the island airport runway clear
        if (rand() < 0.3) continue;
        const s = 0.5 + rand() * 1.0;
        m4.compose(p.set(tx, 0.7 + 1.2 * s, tz), q, sc.set(s * (0.9 + rand() * 0.5), s * (1.1 + rand() * 0.6), s));
        trees.setMatrixAt(k++, m4);
      }
      for (let n = 0; n < 8; n++) { lp.push(x + (rand() - 0.5) * rx, 1.2, z + (rand() - 0.5) * rz); lc.push(1.0, 0.75, 0.45); lb.push(0); ls.push(8); }
    });
    trees.count = k;
    this.scene.add(trees);
    const [ax, az, arx] = ISLANDS[0];
    for (let x = ax - arx * 0.8; x <= ax + arx * 0.8; x += 2.5) { lp.push(x, 0.9, az - 2, x, 0.9, az + 2); lc.push(0.6, 0.8, 1.0, 0.6, 0.8, 1.0); lb.push(0, 0); ls.push(6, 6); }
    this.makeStaticLights(lp, lc, lb, ls);
  }

  // ---------- buildings from real footprints ----------
  // Real footprints give the right outlines and heights; this adds what sits on top of them.
  addRooftops(blds) {
    const extra = [];
    const inPoly = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const xi = p[i], zi = p[i + 1], xj = p[j], zj = p[j + 1]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
    const rect = (x, z, w, d) => new Float32Array([x - w, z - d, x + w, z - d, x + w, z + d, x - w, z + d]);
    const plant = [0.045, 0.045, 0.055];
    this.mastTips = [];
    for (const b of blds) {
      const p = b.pts, n = p.length / 2;
      if (b.custom || b.top - b.base < 3) continue;
      b.parapet = 0.22;
      let cx = 0, cz = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let k = 0; k < n; k++) { const x = p[k * 2], z = p[k * 2 + 1]; cx += x; cz += z; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      cx /= n; cz /= n;
      const bw = x1 - x0, bd = z1 - z0;
      if (bw < 2.5 || bd < 2.5 || !inPoly(cx, cz, p)) continue;
      let roof = b.top;
      if (b.top > 30 && b.style !== 5 && rand() < 0.25) {
        // a lit crown: the footprint pulled in toward its centre and raised a few floors
        const q = new Float32Array(p.length), k2 = 0.74 + rand() * 0.12;
        for (let k = 0; k < n; k++) { q[k * 2] = cx + (p[k * 2] - cx) * k2; q[k * 2 + 1] = cz + (p[k * 2 + 1] - cz) * k2; }
        const ch = 1.6 + rand() * 3.2;
        extra.push({ pts: q, base: b.top, top: b.top + ch, style: b.style, tint: b.tint, lit: b.lit * 0.6, crown: b.crown || 1 + Math.floor(rand() * 4), parapet: 0.15 });
        roof = b.top + ch;
      }
      if (b.top > 6) {
        const count = b.top > 24 ? 1 + (rand() < 0.6 ? 1 : 0) : rand() < 0.55 ? 1 : 0;
        for (let k = 0; k < count; k++) {
          const s = roof > b.top ? 0.6 : 1;
          const w = Math.min(bw, bd) * (0.1 + rand() * 0.12) * s, d = Math.min(bw, bd) * (0.1 + rand() * 0.12) * s;
          const ox = cx + (rand() - 0.5) * bw * 0.3 * s, oz = cz + (rand() - 0.5) * bd * 0.3 * s;
          if (!inPoly(ox - w, oz - d, p) || !inPoly(ox + w, oz + d, p)) continue;
          extra.push({ pts: rect(ox, oz, w, d), base: roof, top: roof + 0.5 + rand() * 1.3, style: 4, tint: plant, lit: 0, crown: 0, parapet: 0 });
        }
      }
      if (b.top > 38 && rand() < 0.4) {
        const mh = 4 + rand() * 6;
        extra.push({ pts: rect(cx, cz, 0.09, 0.09), base: roof, top: roof + mh, style: 4, tint: [0.12, 0.12, 0.14], lit: 0, crown: 0, parapet: 0 });
        this.mastTips.push([cx, roof + mh + 0.3, cz]);
      } else if (b.top > 36) this.mastTips.push([cx, roof + 0.5, cz]);
    }
    return blds.concat(extra);
  }

  buildBuildings(blds) {
    blds = this.addRooftops(blds);
    this.blds2d = blds; // the 2D pixel style draws from the same blocks, landmarks and rooftops included
    const crowns = [[0, 0, 0], [0.9, 0.95, 1.1], [0.2, 0.85, 1.1], [1.1, 0.3, 0.7], [1.1, 0.75, 0.3], [1.2, 0.2, 0.15]];
    let nv = 0, ni = 0;
    for (const b of blds) { const n = b.pts.length / 2; nv += n * 4 + n; ni += n * 6 + (n - 2) * 3; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), u = new Float32Array(nv), hgt = new Float32Array(nv);
    const seed = new Float32Array(nv), tint = new Float32Array(nv * 3), lit = new Float32Array(nv), crown = new Float32Array(nv * 3), style = new Float32Array(nv);
    const idx = new Uint32Array(ni);
    let v = 0, ii = 0;
    const grid = (this.hGrid = { cell: 2, x0: BX0 - 10, z0: BZ0 - 10, w: Math.ceil((BX1 - BX0 + 20) / 2), h: Math.ceil((BZ1 - BZ0 + 20) / 2) });
    grid.data = new Float32Array(grid.w * grid.h);
    this.towers = [];
    const vert = (x, y, z, nx, nz, uu, b, sd) => {
      pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z;
      nor[v * 3] = nx; nor[v * 3 + 1] = nx === 0 && nz === 0 ? 1 : 0; nor[v * 3 + 2] = nz;
      u[v] = uu; hgt[v] = b.top; seed[v] = sd; lit[v] = b.lit; style[v] = b.style;
      tint.set(b.tint, v * 3); crown.set(crowns[b.crown] || crowns[0], v * 3);
      return v++;
    };
    for (const b of blds) {
      const p = b.pts, n = p.length / 2, sd = rand();
      let per = 0, minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
      for (let k = 0; k < n; k++) {
        const x1 = p[k * 2], z1 = p[k * 2 + 1], x2 = p[((k + 1) % n) * 2], z2 = p[((k + 1) % n) * 2 + 1];
        const dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz) || 1e-6;
        const nx = dz / L, nz = -dx / L; // outward for counter-clockwise footprints
        const a0 = vert(x1, b.base, z1, nx, nz, per, b, sd), a1 = vert(x2, b.base, z2, nx, nz, per + L, b, sd);
        const wt = b.top + (b.parapet || 0);
        const a2 = vert(x2, wt, z2, nx, nz, per + L, b, sd), a3 = vert(x1, wt, z1, nx, nz, per, b, sd);
        idx.set([a0, a2, a1, a0, a3, a2], ii); ii += 6;
        per += L;
        minx = Math.min(minx, x1); maxx = Math.max(maxx, x1); minz = Math.min(minz, z1); maxz = Math.max(maxz, z1);
      }
      const contour = [];
      for (let k = 0; k < n; k++) contour.push(new THREE.Vector2(p[k * 2], p[k * 2 + 1]));
      const r0 = v;
      for (let k = 0; k < n; k++) vert(p[k * 2], b.top, p[k * 2 + 1], 0, 0, 0, b, sd);
      const tris = THREE.ShapeUtils.triangulateShape(contour, []);
      for (const [x, y, z] of tris) { idx[ii++] = r0 + x; idx[ii++] = r0 + z; idx[ii++] = r0 + y; }
      for (let gx = Math.floor((minx - grid.x0) / 2); gx <= Math.floor((maxx - grid.x0) / 2); gx++)
        for (let gz = Math.floor((minz - grid.z0) / 2); gz <= Math.floor((maxz - grid.z0) / 2); gz++)
          if (gx >= 0 && gz >= 0 && gx < grid.w && gz < grid.h) grid.data[gz * grid.w + gx] = Math.max(grid.data[gz * grid.w + gx], b.top);
      if (b.top > 36) this.towers.push([(minx + maxx) / 2, b.top, (minz + maxz) / 2]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos.subarray(0, v * 3), 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(nor.subarray(0, v * 3), 3));
    geo.setAttribute("aU", new THREE.BufferAttribute(u.subarray(0, v), 1));
    geo.setAttribute("aHeight", new THREE.BufferAttribute(hgt.subarray(0, v), 1));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seed.subarray(0, v), 1));
    geo.setAttribute("aTint", new THREE.BufferAttribute(tint.subarray(0, v * 3), 3));
    geo.setAttribute("aLit", new THREE.BufferAttribute(lit.subarray(0, v), 1));
    geo.setAttribute("aCrown", new THREE.BufferAttribute(crown.subarray(0, v * 3), 3));
    geo.setAttribute("aStyle", new THREE.BufferAttribute(style.subarray(0, v), 1));
    geo.setIndex(new THREE.BufferAttribute(idx.subarray(0, ii), 1));
    geo.computeBoundingSphere();
    const mat = new THREE.ShaderMaterial({ vertexShader: BUILDING_MERGED_VERT, fragmentShader: BUILDING_FRAG, uniforms: this.shared, side: THREE.DoubleSide, extensions: { derivatives: true } });
    this.buildingMesh = new THREE.Mesh(geo, mat);
    this.buildingMesh.layers.enable(1);
    this.scene.add(this.buildingMesh);
    const ap = [], ac = [], ab = [], as = [];
    this.mastTips.forEach(([x, y, z]) => { ap.push(x, y, z); ac.push(1.6, 0.15, 0.1); ab.push(rand()); as.push(14); });
    this.makeStaticLights(ap, ac, ab, as);
  }

  heightAt(x, z, pad = 1) {
    let h = 0;
    const g = this.hGrid;
    if (g) {
      const gx = Math.floor((x - g.x0) / g.cell), gz = Math.floor((z - g.z0) / g.cell);
      for (let dz = -pad; dz <= pad; dz++) for (let dx = -pad; dx <= pad; dx++) {
        const cx = gx + dx, cz = gz + dz;
        if (cx >= 0 && cz >= 0 && cx < g.w && cz < g.h) h = Math.max(h, g.data[cz * g.w + cx]);
      }
    }
    if (Math.hypot(x - CN.x, z - CN.z) < 9) h = Math.max(h, 112);
    if (Math.hypot(x - DOME.x, z - DOME.z) < DOME.r + 2) h = Math.max(h, 18);
    return h;
  }

  // Ground contact: footprints blurred into a texture so the ground darkens and glows around building bases.
  buildAO(blds) {
    const size = this.mobile ? 1024 : 2048, pad = 20;
    const x0 = BX0 - pad, z0 = BZ0 - pad, w = BX1 - BX0 + pad * 2, h = BZ1 - BZ0 + pad * 2;
    // draw sharp footprints, then shrink once: the downscale does the blurring cheaply
    const big = document.createElement("canvas");
    big.width = big.height = size;
    const g = big.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, size, size);
    g.fillStyle = "#000";
    g.beginPath();
    for (const b of blds) {
      if (b.base > 1) continue;
      const p = b.pts;
      g.moveTo(((p[0] - x0) / w) * size, ((p[1] - z0) / h) * size);
      for (let k = 2; k < p.length; k += 2) g.lineTo(((p[k] - x0) / w) * size, ((p[k + 1] - z0) / h) * size);
      g.closePath();
    }
    g.fill();
    const c = document.createElement("canvas");
    c.width = c.height = size / 4;
    const g2 = c.getContext("2d");
    g2.imageSmoothingEnabled = true;
    g2.imageSmoothingQuality = "high";
    g2.drawImage(big, 0, 0, size / 4, size / 4);
    const tex = new THREE.CanvasTexture(c);
    tex.flipY = false;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    this.shared.uAO.value = tex;
    this.shared.uAOBox.value.set(x0, z0, 1 / w, 1 / h);
  }

  // ---------- streets ----------
  buildRoads(roads) {
    const P = [], N = [], R = [], T = [], I = [];
    const pillars = [];
    for (const road of roads) {
      const p = road.pts, n = p.length / 2;
      if (n < 2) continue;
      const w = ROAD_WIDTH[road.type] / 2, elevated = road.type === 0;
      const y = elevated ? GARDINER_Y : 0.04 + (4 - road.type) * 0.004;
      let s = 0, base = P.length / 3;
      for (let k = 0; k < n; k++) {
        const xp = p[Math.max(0, k - 1) * 2], zp = p[Math.max(0, k - 1) * 2 + 1];
        const xn = p[Math.min(n - 1, k + 1) * 2], zn = p[Math.min(n - 1, k + 1) * 2 + 1];
        let tx = xn - xp, tz = zn - zp; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
        const x = p[k * 2], z = p[k * 2 + 1];
        if (k > 0) s += Math.hypot(x - p[(k - 1) * 2], z - p[(k - 1) * 2 + 1]);
        const nx = -tz, nz = tx;
        P.push(x + nx * w, y, z + nz * w, x - nx * w, y, z - nz * w);
        N.push(0, 1, 0, 0, 1, 0);
        R.push(-1, s, 1, s);
        T.push(road.type, road.type);
        if (k > 0) { const a = base + (k - 1) * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
        if (elevated && k > 0) {
          const seg = Math.hypot(x - p[(k - 1) * 2], z - p[(k - 1) * 2 + 1]);
          for (let d = 0; d < seg; d += 7) { const f = d / seg; pillars.push([p[(k - 1) * 2] + (x - p[(k - 1) * 2]) * f, p[(k - 1) * 2 + 1] + (z - p[(k - 1) * 2 + 1]) * f, Math.atan2(tz, tx)]); }
        }
      }
      if (elevated) {
        // deck edges so the expressway reads as a slab, not a sheet
        for (const side of [0, 1]) {
          const sb = P.length / 3;
          for (let k = 0; k < n; k++) {
            const vi = (base + k * 2 + side) * 3;
            P.push(P[vi], y, P[vi + 2], P[vi], y - 0.55, P[vi + 2]);
            N.push(0, 0, 0, 0, 0, 0); R.push(0, 0, 0, 0); T.push(0, 0);
            if (k > 0) { const a = sb + (k - 1) * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
          }
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute("aRoad", new THREE.Float32BufferAttribute(R, 2));
    g.setAttribute("aType", new THREE.Float32BufferAttribute(T, 1));
    g.setIndex(I);
    const roadMesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: ROAD_VERT, fragmentShader: ROAD_FRAG, uniforms: this.shared, side: THREE.DoubleSide }));
    roadMesh.layers.enable(1);
    this.scene.add(roadMesh);
    const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.45, GARDINER_Y, 1.4).translate(0, GARDINER_Y / 2, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.045, 0.045, 0.06) }), pillars.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(1, 1, 1), pv = new THREE.Vector3();
    pillars.forEach(([x, z, a], k) => { e.set(0, -a, 0); q.setFromEuler(e); m4.compose(pv.set(x, 0, z), q, sc); pm.setMatrixAt(k, m4); });
    pm.layers.enable(1);
    this.scene.add(pm);
  }

  // Streetlights along the main roads and trees along the residential ones.
  buildStreetFurniture(roads) {
    const lights = [], trees = [];
    for (const road of roads) {
      const p = road.pts, n = p.length / 2, w = ROAD_WIDTH[road.type] / 2;
      const step = road.type === 0 ? 8 : road.type <= 2 ? 10 : road.type === 3 ? 14 : 7;
      let carry = step / 2;
      for (let k = 1; k < n; k++) {
        const x1 = p[(k - 1) * 2], z1 = p[(k - 1) * 2 + 1], x2 = p[k * 2], z2 = p[k * 2 + 1];
        const L = Math.hypot(x2 - x1, z2 - z1); if (L < 1e-3) continue;
        const tx = (x2 - x1) / L, tz = (z2 - z1) / L, nx = -tz, nz = tx;
        for (let d = carry; d < L; d += step) {
          const x = x1 + tx * d, z = z1 + tz * d;
          for (const side of [-1, 1]) {
            if (road.type === 4) { if (rand() < 0.7) trees.push([x + nx * (w + 0.6) * side, z + nz * (w + 0.6) * side]); }
            else {
              const lx = x + nx * (w + 0.25) * side, lz = z + nz * (w + 0.25) * side;
              // no street lamps on Union Station's raised track deck (the trains' platforms have their own)
              if (road.type !== 0 && lx > 80 && lx < 153 && lz > -21 && lz < -0.5) continue;
              lights.push([lx, lz, road.type === 0 ? GARDINER_Y : 0]);
            }
          }
        }
        carry = (carry - L) % step; if (carry < 0) carry += step;
      }
    }
    const pole = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 1.7, 0.07).translate(0, 0.85, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.06, 0.06, 0.07) }), lights.length);
    const m4 = new THREE.Matrix4();
    const lp = [], lc = [], lb = [], ls = [];
    lights.forEach(([x, z, y], k) => { m4.makeTranslation(x, y, z); pole.setMatrixAt(k, m4); lp.push(x, y + 1.75, z); lc.push(1.25, 0.78, 0.42); lb.push(0); ls.push(5); });
    this.scene.add(pole);
    this.makeStaticLights(lp, lc, lb, ls);
    const treeGeo = mergeGeometries([new THREE.IcosahedronGeometry(0.55, 1).translate(0, 1.15, 0), new THREE.BoxGeometry(0.08, 0.7, 0.08).translate(0, 0.35, 0).toNonIndexed()]);
    const tm = new THREE.InstancedMesh(treeGeo, this.treeMat, trees.length);
    const q = new THREE.Quaternion(), sc = new THREE.Vector3(), pv = new THREE.Vector3();
    trees.forEach(([x, z], k) => { const s = 0.7 + rand() * 0.6; m4.compose(pv.set(x, 0, z), q, sc.set(s, s, s)); tm.setMatrixAt(k, m4); });
    this.scene.add(tm);
  }

  // ---------- moving things ----------
  makePath(p) {
    const n = p.length / 2, cum = new Float32Array(n);
    for (let k = 1; k < n; k++) cum[k] = cum[k - 1] + Math.hypot(p[k * 2] - p[(k - 1) * 2], p[k * 2 + 1] - p[(k - 1) * 2 + 1]);
    return { p, cum, len: cum[n - 1] };
  }

  samplePath(path, s, out) {
    const { p, cum } = path;
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
    const L = cum[hi] - cum[lo] || 1e-6, f = (s - cum[lo]) / L;
    const x1 = p[lo * 2], z1 = p[lo * 2 + 1], x2 = p[hi * 2], z2 = p[hi * 2 + 1];
    out.x = x1 + (x2 - x1) * f; out.z = z1 + (z2 - z1) * f;
    out.tx = (x2 - x1) / L; out.tz = (z2 - z1) / L;
    return out;
  }

  buildTraffic(roads) {
    const density = [0.12, 0.06, 0.035, 0.025, 0.008].map((d) => d * (this.mobile ? 0.5 : 1));
    for (const road of roads) {
      if (road.pts.length < 4) continue;
      const path = this.makePath(road.pts);
      if (path.len < 6) continue;
      const w = ROAD_WIDTH[road.type];
      for (const dir of [1, -1]) {
        const count = Math.round(path.len * density[road.type]);
        for (let k = 0; k < count; k++) {
          this.cars.push({ path, s: rand() * path.len, dir, speed: (road.type === 0 ? 7 : 3.2) * (0.7 + rand() * 0.6), lane: dir * w * (road.type === 0 ? 0.3 : 0.25), y: road.type === 0 ? GARDINER_Y : 0.04 });
        }
      }
    }
    const n = this.cars.length;
    const g = new THREE.BufferGeometry();
    this.carPos = new Float32Array(n * 2 * 3);
    const col = new Float32Array(n * 2 * 3), blink = new Float32Array(n * 2), size = new Float32Array(n * 2).fill(3.2);
    this.cars.forEach((c, k) => { const cc = c.dir > 0 ? [1.6, 1.5, 1.3] : [1.7, 0.15, 0.1]; col.set(cc, k * 6); col.set(cc, k * 6 + 3); });
    g.setAttribute("position", new THREE.BufferAttribute(this.carPos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aBlink", new THREE.BufferAttribute(blink, 1));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    this.carLights = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: STATIC_LIGHTS_VERT, fragmentShader: GLOW_FRAG, uniforms: this.shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.carLights.frustumCulled = false;
    this.scene.add(this.carLights);
    const body = mergeGeometries([new THREE.BoxGeometry(0.9, 0.2, 0.38).translate(0, 0.14, 0), new THREE.BoxGeometry(0.48, 0.16, 0.34).translate(-0.06, 0.31, 0)]);
    this.carMesh = new THREE.InstancedMesh(body, new THREE.MeshBasicMaterial(), n);
    const paints = [[0.05, 0.05, 0.06], [0.12, 0.12, 0.13], [0.16, 0.03, 0.03], [0.03, 0.05, 0.12], [0.14, 0.14, 0.15], [0.2, 0.15, 0.03]];
    for (let k = 0; k < n; k++) this.carMesh.setColorAt(k, new THREE.Color(...paints[Math.floor(rand() * paints.length)]));
    this.carMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.carMesh.frustumCulled = false;
    this.scene.add(this.carMesh);
    this.tmpS = { x: 0, z: 0, tx: 1, tz: 0 };
    this.m4 = new THREE.Matrix4();
  }

  updateTraffic(dt) {
    if (!this.cars.length) return;
    const P = this.carPos, S = this.tmpS, m = this.m4;
    for (let k = 0; k < this.cars.length; k++) {
      const c = this.cars[k];
      c.s += c.speed * dt * c.dir;
      if (c.s > c.path.len) c.s -= c.path.len; else if (c.s < 0) c.s += c.path.len;
      this.samplePath(c.path, c.s, S);
      const nx = -S.tz, nz = S.tx, x = S.x + nx * c.lane, z = S.z + nz * c.lane;
      const fx = S.tx * c.dir * 0.42, fz = S.tz * c.dir * 0.42, y = c.y + 0.14;
      P[k * 6] = x + fx + nx * 0.13; P[k * 6 + 1] = y; P[k * 6 + 2] = z + fz + nz * 0.13;
      P[k * 6 + 3] = x + fx - nx * 0.13; P[k * 6 + 4] = y; P[k * 6 + 5] = z + fz - nz * 0.13;
      const yaw = Math.atan2(-S.tz * c.dir, S.tx * c.dir);
      m.makeRotationY(yaw); m.setPosition(x, c.y, z);
      this.carMesh.setMatrixAt(k, m);
    }
    this.carLights.geometry.attributes.position.needsUpdate = true;
    this.carMesh.instanceMatrix.needsUpdate = true;
  }

  buildStreetcars() {
    this.streetcars = [];
    // follow the real centre lines of King and Queen (they drift a little off the grid toward the west end)
    const track = (name) => {
      const pts = STREET_LABELS.filter((l) => l[0].startsWith(name)).map((l) => [l[1], l[2]]).sort((a, b) => a[0] - b[0]);
      return (x) => {
        if (pts.length < 2) return null;
        if (x <= pts[0][0]) return pts[0][1];
        for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, z0] = pts[i - 1], [x1, z1] = pts[i]; return z0 + ((z1 - z0) * (x - x0)) / (x1 - x0); }
        return pts[pts.length - 1][1];
      };
    };
    this.kingTrack = track("King St");
    this.queenTrack = track("Queen St");
    const body = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 0.05, 0.04) });
    const glass = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 0.9, 0.6) });
    const roof = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.08, 0.08, 0.09) });
    for (const z of [META.king, META.queen]) {
      for (const dir of [1, -1]) {
        for (let k = 0; k < 3; k++) {
          const g = new THREE.Group();
          const b = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 3.6, 8, 1).rotateZ(Math.PI / 2).scale(1, 1, 1.15), body);
          b.position.y = 0.38;
          const lower = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.3, 0.56), body);
          lower.position.y = 0.2;
          const w = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.16, 0.6), glass);
          w.position.y = 0.46;
          const r = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 0.4), roof);
          r.position.y = 0.68;
          const pole = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.5, 0.03), roof);
          pole.position.set(-0.8 * dir, 0.95, 0); pole.rotation.z = 0.6 * dir;
          g.add(lower, b, w, r, pole);
          g.position.set(0, 0.04, z + dir * 0.6);
          if (dir < 0) g.rotation.y = Math.PI;
          this.scene.add(g);
          this.streetcars.push({ g, dir, line: z === META.king ? "king" : "queen", track: z === META.king ? this.kingTrack : this.queenTrack, phase: k * 230 + rand() * 120 });
        }
      }
    }
  }

  // ---------- landmarks ----------
  buildTower() {
    // uShow drives the LED light shows (flair/night/towerShow.js); left at zero the tower keeps its everyday wave
    this.towerShow = { value: new THREE.Vector3() };
    const mat = new THREE.ShaderMaterial({ vertexShader: SIMPLE_VERT, fragmentShader: TOWER_FRAG, uniforms: { ...this.shared, uShow: this.towerShow } });
    const warm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 0.95, 0.6) });
    const cool = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 0.95, 1.3) });
    const g = new THREE.Group();
    const add = (geo, y, m = mat) => { const mesh = new THREE.Mesh(geo, m); mesh.position.y = y; mesh.layers.enable(1); g.add(mesh); return mesh; };
    // the Y-shaped base: three tapering legs braced against a hexagonal core
    const leg = () => {
      const geo = new THREE.BufferGeometry();
      const b0 = [0, 0.95], b1 = [8.5, 0.95], t0 = [0, 0.8], t1 = [1.6, 0.8];
      const v = [
        [b0[0], 0, -b0[1]], [b1[0], 0, -b1[1]], [b1[0], 0, b1[1]], [b0[0], 0, b0[1]],
        [t0[0], 46, -t0[1]], [t1[0], 46, -t1[1]], [t1[0], 46, t1[1]], [t0[0], 46, t0[1]],
      ];
      const f = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]];
      const pos = [];
      for (const [a, b, c, d] of f) pos.push(...v[a], ...v[b], ...v[c], ...v[a], ...v[c], ...v[d]);
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.computeVertexNormals();
      return geo;
    };
    for (let k = 0; k < 3; k++) { const m = add(leg(), 0); m.rotation.y = (k / 3) * Math.PI * 2 + Math.PI / 6; }
    add(new THREE.CylinderGeometry(1.5, 2.6, 66, 6), 33);
    // main pod: skirt, two glass levels, cap
    add(new THREE.CylinderGeometry(6.7, 1.8, 4.2, 64), 62.6);
    add(new THREE.CylinderGeometry(7.0, 6.7, 1.3, 64), 65.35);
    add(new THREE.CylinderGeometry(7.05, 7.05, 0.75, 64, 1, true), 66.4, warm);
    add(new THREE.CylinderGeometry(6.7, 7.0, 1.2, 64), 67.4);
    add(new THREE.CylinderGeometry(6.75, 6.75, 0.45, 64, 1, true), 68.2, cool);
    add(new THREE.CylinderGeometry(4.2, 6.7, 1.8, 64), 69.3);
    add(new THREE.CylinderGeometry(1.1, 1.45, 17, 12), 78.7);
    // SkyPod and the antenna in three steps
    add(new THREE.CylinderGeometry(2.4, 2.0, 1.2, 32), 87.6);
    add(new THREE.CylinderGeometry(2.45, 2.45, 0.4, 32, 1, true), 88.3, warm);
    add(new THREE.CylinderGeometry(1.6, 2.4, 0.8, 32), 88.9);
    add(new THREE.CylinderGeometry(0.55, 0.65, 6, 8), 92.3);
    add(new THREE.CylinderGeometry(0.38, 0.5, 7, 8), 98.8);
    add(new THREE.CylinderGeometry(0.12, 0.33, 7.8, 8), 106.2);
    g.position.set(CN.x, 0, CN.z);
    this.scene.add(g);
    this.makeStaticLights(
      [CN.x, 110.3, CN.z, CN.x, 102.4, CN.z, CN.x, 95.4, CN.z, CN.x + 7, 70.5, CN.z, CN.x - 7, 70.5, CN.z],
      [2, 0.15, 0.1, 2, 0.15, 0.1, 2, 0.15, 0.1, 1.8, 1.8, 1.9, 1.8, 1.8, 1.9],
      [0.1, 0.4, 0.7, 0.25, 0.75], [20, 14, 14, 10, 10]
    );
  }

  buildDome() {
    const { x, z, r } = DOME;
    const wallH = 9;
    const walls = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.02, wallH, 96, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.075, 0.08, 0.1) }));
    walls.position.set(x, wallH / 2, z);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 72, 18, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.13, 0.14, 0.18) }));
    dome.scale.set(1, 0.36, 1);
    dome.position.set(x, wallH, z);
    walls.layers.enable(1); dome.layers.enable(1);
    const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 1.2, 1.35) });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.25, 6, 128), glow);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, wallH, z);
    const g = new THREE.Group();
    // the four roof panels' seams, plus vertical light strips around the drum
    for (let k = 0; k < 3; k++) {
      const seam = new THREE.Mesh(new THREE.TorusGeometry(r * 0.999, 0.12, 4, 96, Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.6, 0.75) }));
      seam.rotation.y = Math.PI / 2;
      seam.position.x = (k - 1) * r * 0.42;
      seam.scale.set(1, 0.36, Math.sqrt(1 - ((k - 1) * 0.42) ** 2));
      g.add(seam);
    }
    g.position.set(x, wallH, z);
    const strips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.25, wallH * 0.8, 0.12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 0.85, 1.1) }), 40);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(1, 1, 1), pv = new THREE.Vector3();
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      e.set(0, -a, 0); q.setFromEuler(e);
      m4.compose(pv.set(x + Math.cos(a) * (r + 0.1), wallH * 0.48, z + Math.sin(a) * (r + 0.1)), q, sc);
      strips.setMatrixAt(k, m4);
    }
    this.scene.add(walls, dome, ring, g, strips);
  }

  buildSkyLights() {
    this.plane = this.makeStaticLights([0, 0, 0, 0, 0, 0, 0, 0, 0], [1.6, 1.6, 1.6, 1.6, 0.2, 0.2, 0.2, 1.6, 0.4], [0.2, 0, 0], [30, 18, 18]);
    this.plane.frustumCulled = false;
  }

  buildPrecip() {
    const n = this.mobile ? 2500 : 5000, pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos.set([(rand() - 0.5) * 90, rand() * 70, (rand() - 0.5) * 90], i * 3); seed[i] = rand(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    this.precipMat = new THREE.ShaderMaterial({
      vertexShader: PRECIP_VERT, fragmentShader: PRECIP_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: this.shared.uTime, uPx: this.shared.uPx, uMode: { value: 0 }, uCam: { value: new THREE.Vector3() } },
    });
    this.precip = new THREE.Points(g, this.precipMat);
    this.precip.frustumCulled = false;
    this.scene.add(this.precip);
  }

  // Moonlight shadows: the static city is drawn once from the moon into a depth map.
  buildShadows() {
    const size = this.mobile ? 1024 : 2048;
    const target = new THREE.WebGLRenderTarget(size, size, { depthTexture: new THREE.DepthTexture(size, size) });
    const cx = (BX0 + BX1) / 2, cz = (BZ0 + BZ1) / 2, half = Math.max(BX1 - BX0, BZ1 - BZ0) * 0.62;
    const cam = new THREE.OrthographicCamera(-half, half, half, -half, 10, 1400);
    // shadows use a higher moon than the one drawn in the sky, so they stay readable rather than stretching for blocks
    cam.position.set(cx, 0, cz).addScaledVector(new THREE.Vector3(0.42, 0.85, -0.86).normalize(), 700);
    cam.lookAt(cx, 0, cz);
    cam.layers.set(1);
    cam.updateMatrixWorld();
    const r = this.renderer;
    this.scene.overrideMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    r.setRenderTarget(target);
    r.clear();
    r.render(this.scene, cam);
    r.setRenderTarget(null);
    this.scene.overrideMaterial = null;
    this.shared.uShadow.value = target.depthTexture;
    this.shared.uShadowMat.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.shared.uShadowOn.value = 1;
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

  setLook(name) {
    const L = LOOKS[name] || LOOKS.neon, s = this.shared, sky = this.skyMat.uniforms;
    this.look = L;
    s.uFog.value.setRGB(...L.fog);
    s.uHorizon.value.setRGB(...L.horizon);
    s.uLedA.value.setRGB(...L.ledA);
    s.uLedB.value.setRGB(...L.ledB);
    s.uWin.value = L.win; s.uSnow.value = L.snow; s.uWet.value = L.wet;
    sky.uTop.value.setRGB(...L.top); sky.uMid.value.setRGB(...L.mid); sky.uMoon.value = L.moon; sky.uGlow.value.setRGB(...L.glow);
    this.scene.fog.color.setRGB(...L.fog);
    this.bloom.strength = L.bloom;
    this.landMat.color.setRGB(...L.land);
    this.treeMat.color.setRGB(...L.tree);
    this.stars.visible = L.moon > 0.3;
    this.precip.visible = L.precip > 0;
    this.precipMat.uniforms.uMode.value = L.precip;
  }

  // ---------- running ----------
  setProgress(t) {
    this.target = Math.max(0, Math.min(STATIONS.length - 1, t));
    if (!this.started) { this.started = true; this.t = this.target; }
  }

  // The 2D style takes over the screen: stop drawing (and hide) the 3D city until it comes back.
  setActive(on) {
    if (on === !this.inactive) return;
    this.inactive = !on;
    this.canvas.classList.toggle("off", !on);
    cancelAnimationFrame(this.raf);
    if (on) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); if (this.mini) this.setRender(this.renderMode, false); }
    else for (const p of this.places) if (p.node) { p.shown = false; p.node.classList.remove("on"); p.node.style.opacity = "0"; }
  }

  // Render style. "pixel" draws the city at about 300 px tall with no anti-aliasing and lets the browser
  // scale it up with hard edges, then a finish pass adds a limited palette, dithering and a tilt-shift blur.
  setRender(name, resize = true) {
    const mode = { hd: 0, cinema: 1, pixel: 2, comic: 3 }[name] ?? 0;
    this.renderMode = ["hd", "cinema", "pixel", "comic"][mode];
    this.pixel = mode === 2;
    this.finish.uniforms.uMode.value = mode;
    this.canvas.classList.toggle("pixelated", this.pixel);
    const samples = this.pixel || this.lite ? 0 : this.mobile ? 2 : 4;
    if (!this.composer || samples !== this.samples || mode !== this.composerMode) {
      this.composer?.dispose?.();
      const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples });
      this.composer = new EffectComposer(this.renderer, rt);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.composer.addPass(this.bloom);
      if (mode) this.composer.addPass(this.finish);
      this.samples = samples;
      this.composerMode = mode;
    }
    if (this.mini) {
      const S = this.pixel ? 60 : 240;
      if (this.mini.width !== S) { this.mini.width = this.mini.height = S; this.miniCtx.imageSmoothingEnabled = !this.pixel; }
    }
    if (resize) this.resize();
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    // pixel mode: one render pixel per 3-4 screen pixels, about 300 render pixels tall whatever the screen
    this.pixelSize = this.pixel ? Math.max(2, Math.round(h / 300)) : 1;
    this.px = this.pixel ? 1 / this.pixelSize : this.basePx;
    this.shared.uPx.value = this.px;
    if (this.streetNames) this.streetNames.material.uniforms.uPx.value = this.px;
    this.renderer.setPixelRatio(this.px);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.px);
    this.composer.setSize(w, h);
    this.bloom.resolution.set((w * this.px) / 2, (h * this.px) / 2);
    this.finish.uniforms.uRes.value.set(Math.round(w * this.px), Math.round(h * this.px));
    this.finish.uniforms.uPixel.value = this.pixel ? 1 : Math.round(4 * this.px);
    this.aspect = w / h;
    this.camera.aspect = w / h;
  }

  // Where the scroll-driven camera wants to be right now (written into sPos, sLook, sFov).
  scrollPose(dt) {
    const N = STATIONS.length - 1, t = this.t, k = this.time;
    this.posCurve.getPoint(t / N, this.sPos);
    this.lookCurve.getPoint(t / N, this.sLook);
    if (!this.reduced) { this.sPos.x += Math.sin(k * 0.2) * 0.6; this.sPos.y += Math.sin(k * 0.31) * 0.3; }
    const need = this.heightAt(this.sPos.x, this.sPos.z) + 3;
    const want = Math.max(0, need - this.sPos.y);
    this.lift = this.snap || dt === 0 ? want : this.lift + (want - this.lift) * (1 - Math.exp(-dt * 8));
    this.sPos.y += this.lift;
    const i = Math.min(N - 1, Math.floor(t)), f = t - i, ff = f * f * (3 - 2 * f);
    let fov = STATIONS[i].fov + (STATIONS[i + 1].fov - STATIONS[i].fov) * ff;
    if (this.aspect < 0.8) fov = Math.min(70, fov * 1.3);
    this.sFov = fov;
  }

  setFov(fov) {
    if (Math.abs(this.camera.fov - fov) > 1e-3) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
  }

  tick(now) {
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.now = now / 1000;
    if (!this.reduced) this.time += dt;
    this.t = this.snap ? this.target : this.t + (this.target - this.t) * (1 - Math.exp(-dt * (this.reduced ? 12 : 3)));
    const s = this.shared, k = this.time, t = this.t;

    this.scrollPose(dt);
    if (this.fly) this.updateFly();
    else if (this.mode === "explore") this.updateExplore(dt);
    else {
      this.camera.position.copy(this.sPos);
      this.camera.lookAt(this.sLook);
      this.curLook.copy(this.sLook);
      this.setFov(this.sFov);
    }

    s.uTime.value = k;
    this.finish.uniforms.uTime.value = k;
    const aerial = this.mode === "scroll" ? Math.max(0, 1 - Math.abs(t - 4) * 1.2) : sstep(70, 280, this.camera.position.y);
    s.uFogDensity.value = this.look.fogDensity * (1 - 0.5 * aerial);
    this.scene.fog.density = s.uFogDensity.value;
    s.uLed.value.copy(s.uLedA.value).lerp(s.uLedB.value, 0.5 + 0.5 * Math.sin(k * 0.8 - 6));
    this.sky.position.copy(this.camera.position);
    this.stars.position.copy(this.camera.position);
    this.precipMat.uniforms.uCam.value.copy(this.camera.position);

    if (this.loaded) {
      for (const L of this.animated) L.update(k, this.reduced ? 0 : dt, this);
      this.updateTraffic(this.reduced ? 0 : dt);
      for (const c of this.streetcars) {
        const span = BX1 - BX0;
        c.g.position.x = BX0 + ((((c.phase + k * 2.2 * c.dir) % span) + span) % span);
        const tz = c.track(c.g.position.x);
        if (tz !== null) c.g.position.z = tz + c.dir * 0.6;
      }
    }
    const pa = this.plane.geometry.attributes.position, u = (k * 0.008) % 1;
    const px = 700 - u * 1000, py = 120 - u * 112, pz = -200 + u * 300;
    pa.setXYZ(0, px, py, pz); pa.setXYZ(1, px - 2.5, py, pz + 1); pa.setXYZ(2, px + 2.5, py, pz - 1);
    pa.needsUpdate = true;

    this.composer.render();
    if (this.labelEls && this.mode === "explore") this.updateLabels();
    if (this.mini && this.frame % 2 === 0) this.drawMinimap();
    this.frame++;
  }

  // ---------- toolkit for landmark and flair modules (see landmarks/index.js and flair/index.js) ----------
  makeKit() {
    const ccw = (p) => {
      let a = 0;
      for (let i = 0, n = p.length / 2; i < n; i++) { const j = (i + 1) % n; a += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; }
      if (a >= 0) return p;
      const q = new Float32Array(p.length);
      for (let i = 0, n = p.length / 2; i < n; i++) { q[i * 2] = p[(n - 1 - i) * 2]; q[i * 2 + 1] = p[(n - 1 - i) * 2 + 1]; }
      return q;
    };
    const ang = (META.gridAngleDeg * Math.PI) / 180, lat0 = 43.64256, lon0 = -79.38706;
    return {
      THREE, scene: this.scene, shared: this.shared, rand, META, roads: this.roads, rails: this.rails, shoreAt, ISLANDS,
      bounds: { x0: BX0, x1: BX1, z0: BZ0, z1: BZ1 }, places: this.places, camera: this.camera, mobile: this.mobile,
      heightAt: (x, z, pad) => this.heightAt(x, z, pad),
      // polylines: makePath(Float32Array [x, z, ...]) -> { p, cum, len }; samplePath(path, distance, out) fills out.x/z and unit tangent out.tx/tz
      makePath: (p) => this.makePath(p),
      samplePath: (path, s, out) => this.samplePath(path, s, out),
      // latitude/longitude to map units (x east, z south)
      fromLatLon: (lat, lon) => {
        const e = ((lon - lon0) * Math.cos((lat0 * Math.PI) / 180) * 111320) / META.scale, n = ((lat - lat0) * 110574) / META.scale;
        return [e * Math.cos(ang) + n * Math.sin(ang), e * Math.sin(ang) - n * Math.cos(ang)];
      },
      // footprints
      poly: (pts) => ccw(new Float32Array(pts.flat())),
      rect: (x, z, hw, hd, rot = 0) => {
        const c = Math.cos(rot), s = Math.sin(rot), out = [];
        for (const [u, v] of [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]) out.push(x + u * c - v * s, z + u * s + v * c);
        return ccw(new Float32Array(out));
      },
      ngon: (x, z, r, n, rot = 0) => {
        const out = [];
        for (let k = 0; k < n; k++) { const a = rot + (k / n) * Math.PI * 2; out.push(x + Math.cos(a) * r, z + Math.sin(a) * r); }
        return ccw(new Float32Array(out));
      },
      inset: (p, f, cx, cz) => { const q = new Float32Array(p.length); for (let k = 0; k < p.length; k += 2) { q[k] = cx + (p[k] - cx) * f; q[k + 1] = cz + (p[k + 1] - cz) * f; } return q; },
      block: (pts, opts) => ({ ...opts, pts: ccw(pts) }),
      // glowing points (window lights, beacons): positions [x,y,z,...], colours [r,g,b,...], blink 0..1 (0 = steady), size in px
      lights: (pos, col, blink, size) => this.makeStaticLights(pos, col, blink, size),
      // flat unlit colours; values above 1 bloom
      basic: (r, g, b, opts = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), ...opts }),
    };
  }

  // ---------- explore mode ----------
  exploreFov() { return this.aspect < 0.8 ? 64 : 50; }

  // Free camera over the whole map: drag to pan, right-drag or two fingers to turn, scroll or pinch to zoom, WASD to fly.
  setExplore(on) {
    if (on === (this.mode === "explore")) return;
    if (this.frame === 0) { this.scrollPose(0); this.camera.position.copy(this.sPos); this.curLook.copy(this.sLook); }
    if (on) {
      this.mode = "explore";
      const c = (this.controls = new MapControls(this.camera, this.canvas));
      Object.assign(c, {
        enabled: false, enableDamping: true, dampingFactor: 0.09, zoomToCursor: true,
        minDistance: 10, maxDistance: 620, minPolarAngle: 0.06, maxPolarAngle: 1.47,
        rotateSpeed: 0.55, zoomSpeed: 1.1, panSpeed: 1,
      });
      window.addEventListener("keydown", this.onKey);
      window.addEventListener("keyup", this.onKey);
      window.addEventListener("blur", this.onBlur);
      // a drag, click or scroll on the map takes the camera back from the tour and the zoom buttons
      this.onUserInput ??= () => { this.stopTour(); this.glide = null; };
      this.canvas.addEventListener("pointerdown", this.onUserInput);
      this.canvas.addEventListener("wheel", this.onUserInput, { passive: true });
      this.compassEl = document.querySelector("[data-compass]");
      this.overview(2.2);
    } else {
      this.stopTour();
      this.glide = null;
      this.mode = "leaving";
      this.follow = null;
      this.keys.clear();
      window.removeEventListener("keydown", this.onKey);
      window.removeEventListener("keyup", this.onKey);
      window.removeEventListener("blur", this.onBlur);
      if (this.onUserInput) { this.canvas.removeEventListener("pointerdown", this.onUserInput); this.canvas.removeEventListener("wheel", this.onUserInput); }
      if (this.streetNames) { this.streetNames.visible = false; this.streetNames.material.uniforms.uOn.value = 0; }
      if (this.controls) { this.controls.dispose(); this.controls = null; this.canvas.style.touchAction = ""; }
      for (const p of this.places) if (p.node) { p.shown = false; p.node.classList.remove("on"); p.node.style.opacity = "0"; }
      this.startFly(() => ({ pos: this.sPos, look: this.sLook, fov: this.sFov }), 1.7, () => { this.mode = "scroll"; });
    }
  }

  startFly(to, dur, then) {
    const end = typeof to === "function" ? to() : to;
    const span = this.camera.position.distanceTo(end.pos);
    this.follow = null;
    if (this.controls) this.controls.enabled = false;
    this.fly = {
      p0: this.camera.position.clone(), l0: this.curLook.clone(), f0: this.camera.fov, to, then,
      start: this.now, dur: this.reduced || this.snap ? 0.001 : dur * clamp(0.55 + span / 600, 0.6, 1.2), arc: Math.min(70, span * 0.16),
    };
    this.emitInfo(true);
  }

  updateFly() {
    const f = this.fly, u = Math.min(1, (this.now - f.start) / f.dur);
    const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    const to = typeof f.to === "function" ? f.to() : f.to;
    const cam = this.camera.position;
    cam.lerpVectors(f.p0, to.pos, e);
    cam.y += Math.sin(Math.PI * e) * f.arc;
    cam.y = Math.max(cam.y, this.heightAt(cam.x, cam.z) + 3, 1.5);
    this.curLook.lerpVectors(f.l0, to.look, e);
    this.camera.lookAt(this.curLook);
    this.setFov(f.f0 + (to.fov - f.f0) * e);
    if (u >= 1) { this.fly = null; f.then?.(); }
  }

  // Give the camera back to the person once a flight lands.
  handOver(look) {
    if (!this.controls) return;
    this.controls.target.copy(look);
    this.controls.enabled = true;
    this.controls.update();
  }

  overview(dur = 1.8) {
    if (this.mode !== "explore") return;
    this.stopTour();
    const o = this.aspect < 0.8 ? OVERVIEW_TALL : OVERVIEW, look = new THREE.Vector3(...o.look);
    this.startFly({ pos: new THREE.Vector3(...o.pos), look, fov: this.exploreFov() }, dur, () => this.handOver(look));
  }

  // A map pin was clicked: fly there and tell the page, which opens the place card.
  select(id) {
    this.flyTo(id);
    window.dispatchEvent(new CustomEvent("city:select", { detail: id }));
  }

  // Ring the chosen place's pin (and its dot on the minimap); null clears it.
  highlight(id) {
    this.picked = id;
    for (const p of this.places) p.node?.classList.toggle("sel", p.id === id);
  }

  // Fly to a named place, keeping roughly the same compass heading so the map doesn't spin.
  // `then` runs after landing; the guided tour passes one, and any other flight ends the tour.
  flyTo(id, then) {
    const p = this.places.find((q) => q.id === id);
    if (!p || this.mode !== "explore") return;
    if (!then) this.stopTour();
    const look = new THREE.Vector3(p.at[0], p.focus, p.at[1]);
    const cam = this.camera.position;
    let az = Math.atan2(cam.z - look.z, cam.x - look.x);
    if (Math.hypot(cam.x - look.x, cam.z - look.z) < 1) az = Math.PI / 2;
    const pos = new THREE.Vector3(
      look.x + Math.cos(az) * Math.cos(p.el) * p.dist,
      look.y + Math.sin(p.el) * p.dist,
      look.z + Math.sin(az) * Math.cos(p.el) * p.dist,
    );
    pos.y = Math.max(pos.y, this.heightAt(pos.x, pos.z) + 8);
    this.startFly({ pos, look, fov: this.exploreFov() }, then ? 2.6 : 1.8, () => { this.handOver(look); then?.(); });
  }

  // ---------- guided tour: fly from stop to stop, pausing on each with a slow orbit ----------
  startTour(ids) {
    if (this.mode !== "explore" || !ids?.length) return;
    this.stopTour();
    this.glide = null;
    this.tour = { ids, i: -1, dwell: 0 };
    this.nextStop();
  }

  nextStop() {
    const T = this.tour;
    if (!T) return;
    T.i++;
    T.dwell = 0;
    if (T.i >= T.ids.length) { this.tour = null; this.overview(2.6); return; }
    this.flyTo(T.ids[T.i], () => { if (this.tour === T) T.dwell = this.now; });
    this.emitInfo(true);
  }

  // Any drag, click, key or other flight ends the tour; a flight in progress stops where it is.
  stopTour() {
    if (!this.tour) return;
    this.tour = null;
    if (this.fly && this.controls) { this.fly = null; this.handOver(this.curLook); }
    this.emitInfo(true);
  }

  // ---------- zoom buttons and compass: ease the camera around, or toward, the point it looks at ----------
  glideTo(az, dist, dur) {
    const c = this.controls;
    if (!c || this.fly || this.mode !== "explore") return;
    this.stopTour();
    const off = this.v1.copy(this.camera.position).sub(c.target), a0 = Math.atan2(off.z, off.x), d0 = off.length();
    let a1 = az ?? a0;
    while (a1 - a0 > Math.PI) a1 -= Math.PI * 2;
    while (a1 - a0 < -Math.PI) a1 += Math.PI * 2;
    this.glide = { a0, a1, d0, d1: clamp(dist ?? d0, c.minDistance, c.maxDistance), start: this.now, dur: this.reduced ? 0.001 : dur };
  }

  zoomBy(f) { if (this.controls) this.glideTo(null, this.camera.position.distanceTo(this.controls.target) * f, 0.45); }

  // Turn so north (up the street grid) is at the top of the screen: the camera due south of its target.
  faceNorth() { this.glideTo(Math.PI / 2, null, 0.9); }

  // ---------- photo mode: render a fresh frame and read it straight back (the drawing buffer isn't kept) ----------
  capture(lines = []) {
    const names = this.streetNames, shown = names?.visible;
    if (names) names.visible = false;
    this.composer.render();
    const src = this.canvas, out = document.createElement("canvas");
    out.width = src.width;
    out.height = src.height;
    const g = out.getContext("2d");
    g.drawImage(src, 0, 0);
    if (names) names.visible = shown;
    // a small caption in the corner, like a postcard
    const u = Math.max(out.width, out.height) / 1440, x = Math.round(28 * u);
    let y = out.height - Math.round(26 * u);
    g.textBaseline = "alphabetic";
    g.shadowColor = "rgba(5, 5, 20, 0.85)";
    g.shadowBlur = 12 * u;
    lines.slice().reverse().forEach((line, k) => {
      const big = k === lines.length - 1;
      g.font = this.pixel
        ? (big ? `700 ${Math.round(32 * u)}px "Pixelify Sans Variable", monospace` : `400 ${Math.round(14 * u)}px "Silkscreen", monospace`)
        : big ? `800 ${Math.round(34 * u)}px "Big Shoulders Display Variable", "Arial Narrow", sans-serif` : `500 ${Math.round(15 * u)}px "Geist Variable", system-ui, sans-serif`;
      g.fillStyle = big ? "#f4f2ff" : "rgba(244, 242, 255, 0.82)";
      g.fillText(line, x, y);
      y -= Math.round((big ? 40 : 24) * u);
    });
    return out.toDataURL("image/png");
  }

  // Glide to a point picked on the minimap, keeping the current viewing angle.
  flyToPoint(x, z) {
    if (this.mode !== "explore" || !this.controls) return;
    this.stopTour();
    const t = this.controls.target, off = this.v1.copy(this.camera.position).sub(t);
    const look = new THREE.Vector3(clamp(x, BX0 - 40, BX1 + 40), 0, clamp(z, BZ0 - 20, 270));
    const pos = look.clone().add(off);
    pos.y = Math.max(pos.y, this.heightAt(pos.x, pos.z) + 8);
    this.startFly({ pos, look, fov: this.exploreFov() }, 1.3, () => this.handOver(look));
  }

  // Ride along behind a streetcar on King Street. Orbit around it freely; WASD or a fly-to gets you off.
  ride() {
    if (this.mode !== "explore" || !this.streetcars) return;
    this.stopTour();
    if (this.follow) { this.follow = null; this.emitInfo(true); return; }
    let car = null, best = -1;
    for (const c of this.streetcars) {
      if (c.line !== "king") continue;
      const left = c.dir > 0 ? BX1 - c.g.position.x : c.g.position.x - BX0;
      if (left > best) { best = left; car = c; }
    }
    if (!car) return;
    const chase = () => {
      const p = car.g.position;
      this.chasePos.set(p.x - car.dir * 10, 3.6, p.z + 0.01);
      this.chaseLook.set(p.x + car.dir * 6, 1.4, p.z);
      return { pos: this.chasePos, look: this.chaseLook, fov: this.exploreFov() + 6 };
    };
    this.startFly(chase, 1.9, () => {
      this.handOver(this.chaseLook);
      this.follow = { car, last: car.g.position.clone() };
      this.emitInfo(true);
    });
  }

  onKey(e) {
    const key = e.key.toLowerCase();
    this.fast = e.shiftKey;
    if (!MOVE_KEYS.has(key)) return;
    if (e.type === "keyup") { this.keys.delete(key); return; }
    if (e.metaKey || e.ctrlKey || e.altKey || e.target?.closest?.("input, textarea, select, [contenteditable]")) return;
    this.keys.add(key);
    this.stopTour();
    this.glide = null;
    e.preventDefault();
  }

  updateExplore(dt) {
    const c = this.controls;
    if (!c) return;
    const cam = this.camera.position, t = c.target, K = this.keys;
    if (K.size) {
      const has = (...names) => (names.some((n) => K.has(n)) ? 1 : 0);
      const fwd = this.camera.getWorldDirection(this.fwd);
      fwd.y = 0;
      fwd.normalize();
      const dist = cam.distanceTo(t), sp = Math.max(16, dist * 0.75) * dt * (this.fast ? 2.6 : 1);
      const f = has("w", "arrowup") - has("s", "arrowdown"), r = has("d", "arrowright") - has("a", "arrowleft");
      const move = this.v1.set(fwd.x * f - fwd.z * r, 0, fwd.z * f + fwd.x * r).multiplyScalar(sp);
      cam.add(move);
      t.add(move);
      const turn = (has("e") - has("q")) * 1.3 * dt;
      if (turn) {
        const ox = cam.x - t.x, oz = cam.z - t.z, cs = Math.cos(turn), sn = Math.sin(turn);
        cam.x = t.x + ox * cs - oz * sn;
        cam.z = t.z + ox * sn + oz * cs;
      }
      const zoom = has("=", "+") - has("-", "_");
      if (zoom) {
        const off = this.v2.copy(cam).sub(t), len = clamp(off.length() * (1 - zoom * dt * 1.6), c.minDistance, c.maxDistance);
        cam.copy(t).add(off.setLength(len));
      }
      if (f || r) this.follow = null;
    }
    if (this.glide) {
      // keep the viewing angle; ease the heading and the distance
      const g = this.glide, u = Math.min(1, (this.now - g.start) / g.dur), e = u * u * (3 - 2 * u);
      const off = this.v2.copy(cam).sub(t), len = off.length() || 1, h = Math.hypot(off.x, off.z);
      const a = g.a0 + (g.a1 - g.a0) * e, k = (g.d0 + (g.d1 - g.d0) * e) / len;
      cam.set(t.x + Math.cos(a) * h * k, t.y + off.y * k, t.z + Math.sin(a) * h * k);
      if (u >= 1) this.glide = null;
    }
    if (this.tour?.dwell) {
      // a slow orbit while the caption is up, then on to the next stop
      if (!this.reduced) {
        const turn = dt * 0.07, ox = cam.x - t.x, oz = cam.z - t.z, cs = Math.cos(turn), sn = Math.sin(turn);
        cam.x = t.x + ox * cs - oz * sn;
        cam.z = t.z + ox * sn + oz * cs;
      }
      if (this.now - this.tour.dwell > TOUR_DWELL) this.nextStop();
    }
    if (this.follow) {
      const p = this.follow.car.g.position, d = this.v1.copy(p).sub(this.follow.last);
      if (Math.abs(d.x) > 30) { this.follow = null; this.emitInfo(true); } // the car looped back to the start of the line
      else { cam.add(d); t.add(d); this.follow.last.copy(p); }
    }
    c.update();
    // keep the view over the map, and the camera out of the buildings and the lake
    const nx = clamp(t.x, BX0 - 40, BX1 + 40), nz = clamp(t.z, BZ0 - 20, 270), ny = clamp(t.y, 0, 120);
    if (nx !== t.x || ny !== t.y || nz !== t.z) {
      cam.x += nx - t.x; cam.y += ny - t.y; cam.z += nz - t.z;
      t.set(nx, ny, nz);
    }
    const floor = Math.max(1.5, this.follow ? this.heightAt(cam.x, cam.z, 0) + 1.4 : this.heightAt(cam.x, cam.z) + 2.5);
    if (cam.y < floor) cam.y = floor;
    this.camera.lookAt(t);
    this.curLook.copy(t);
    this.setFov(this.camera.fov + (this.exploreFov() + (this.follow ? 6 : 0) - this.camera.fov) * (1 - Math.exp(-dt * 4)));
    if (this.now - this.infoAt > 0.25) this.emitInfo();
    // street names fade in once the city is loaded and we're exploring
    if (this.loaded && !this.streetNames) this.buildStreetNames();
    if (this.streetNames) {
      const u = this.streetNames.material.uniforms;
      this.streetNames.visible = true;
      u.uOn.value = Math.min(1, u.uOn.value + dt * 1.5);
      u.uRes.value.set(this.canvas.width, this.canvas.height);
    }
  }

  // Tell the page where we are: the nearest named place, or the lake, and how high up.
  emitInfo(force = false) {
    if (!this.onInfo) return;
    this.infoAt = this.now;
    const t = this.controls ? this.controls.target : this.curLook, cam = this.camera.position;
    let district = t.z > shoreAt(t.x) + 4 ? (onIsland(t.x, t.z) ? "Toronto Islands" : "Lake Ontario") : "Downtown Toronto", best = 85;
    for (const p of this.places) {
      const d = Math.hypot(p.at[0] - t.x, p.at[1] - t.z);
      if (d < best) { best = d; district = p.name; }
    }
    const info = { district, alt: Math.max(0, Math.round((cam.y * 5) / 5) * 5), riding: !!this.follow, flying: !!this.fly, tour: this.tour ? this.tour.i : -1 };
    const old = this.info;
    if (force || info.district !== old.district || info.alt !== old.alt || info.riding !== old.riding || info.flying !== old.flying || info.tour !== old.tour) {
      this.info = info;
      this.onInfo(info);
    }
  }

  // ---------- map pins ----------
  buildLabels(root) {
    this.labelEls = root;
    for (const p of this.places) {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "place";
      el.tabIndex = -1;
      el.innerHTML = `<span class="place-pin"><span class="place-name"></span>${p.note ? '<span class="place-note"></span>' : ""}</span>`;
      el.querySelector(".place-name").textContent = p.name;
      if (p.note) el.querySelector(".place-note").textContent = p.note;
      el.addEventListener("click", () => this.select(p.id));
      root.appendChild(el);
      p.node = el;
      p.shown = false;
    }
  }

  updateLabels() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, cam = this.camera.position, v = this.v2;
    const order = this.places.slice().sort((a, b) => cam.distanceToSquared(a.pos) - cam.distanceToSquared(b.pos));
    const placed = [];
    // pins hide behind the explore panels instead of poking out from under them (panel boxes re-read twice a second)
    if (!(this.now - this.avoidAt < 0.5)) {
      this.avoidAt = this.now;
      this.avoid = [...document.querySelectorAll(".explore.on > .explore-places, .explore.on > .place-card, .explore.on > .tour-caption, .explore.on > .explore-tools, .explore.on > .explore-looks")]
        .map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0);
    }
    for (const p of order) {
      const d = cam.distanceTo(p.pos);
      v.copy(p.pos).project(this.camera);
      const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
      let show = !this.fly && v.z < 1 && x > 40 && x < w - 40 && y > 150 && y < h - 20 && d > 16 && d < (p.far || 950);
      if (show) for (const r of this.avoid) if (x > r.left - p.w / 2 && x < r.right + p.w / 2 && y > r.top && y < r.bottom + 46) { show = false; break; }
      if (show) for (const q of placed) if (Math.abs(q.x - x) < (q.w + p.w) / 2 + 6 && Math.abs(q.y - y) < 34) { show = false; break; }
      if (show) {
        placed.push({ x, y, w: p.w });
        p.node.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        p.node.style.opacity = String(1 - sstep(620, 950, d));
        if (!p.measured && p.node.firstChild.offsetWidth) { p.w = p.node.firstChild.offsetWidth; p.measured = true; }
      }
      if (show !== p.shown) { p.shown = show; p.node.classList.toggle("on", show); if (!show) p.node.style.opacity = "0"; }
    }
  }

  // Street names along the major streets (see streetNames.js): built on the first visit to explore mode.
  buildStreetNames() {
    this.streetNames = makeStreetNames({ px: this.px, far: this.mobile ? 260 : 300 });
    this.scene.add(this.streetNames);
  }

  // Click on the minimap to glide there.
  pickMinimap(clientX, clientY) {
    const m = this.miniView;
    if (!m || !this.mini) return;
    const r = this.mini.getBoundingClientRect(), S = this.mini.width;
    const px = ((clientX - r.left) / r.width) * S - m.R, py = ((clientY - r.top) / r.height) * S - m.R;
    const cs = Math.cos(-m.ang), sn = Math.sin(-m.ang);
    this.flyToPoint((px * cs - py * sn) / m.sc + m.cx, (px * sn + py * cs) / m.sc + m.cz);
  }

  // ---------- HUD minimap ----------
  buildMinimapPaths() {
    this.miniRoads = [0, 1, 2, 3, 4].map(() => new Path2D());
    for (const r of this.roads) {
      const p = r.pts, path = this.miniRoads[r.type];
      path.moveTo(p[0], p[1]);
      for (let k = 2; k < p.length; k += 2) path.lineTo(p[k], p[k + 1]);
    }
    this.miniRail = new Path2D();
    for (const p of this.rails) { this.miniRail.moveTo(p[0], p[1]); for (let k = 2; k < p.length; k += 2) this.miniRail.lineTo(p[k], p[k + 1]); }
    this.miniLake = new Path2D();
    this.miniLake.moveTo(-3000, 3000);
    this.miniLake.lineTo(-3000, shoreAt(-3000));
    for (const [x, z] of META.shore) this.miniLake.lineTo(x, z);
    this.miniLake.lineTo(3000, shoreAt(3000));
    this.miniLake.lineTo(3000, 3000);
    this.miniLake.closePath();
  }

  drawMinimap() {
    const c = this.mini, g = this.miniCtx, S = c.width, R = S / 2;
    const exploring = this.mode === "explore" && this.controls;
    const cam = exploring ? this.controls.target : this.camera.position;
    const range = exploring ? clamp(this.camera.position.distanceTo(cam) * 0.85, 70, 430) : 140 + Math.min(260, cam.y * 0.6);
    const sc = R / range;
    this.camera.getWorldDirection(this.fwd);
    const ang = -Math.PI / 2 - Math.atan2(this.fwd.z, this.fwd.x);
    this.miniView = { cx: cam.x, cz: cam.z, ang, sc, R };
    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath();
    if (this.pixel) g.rect(0, 0, S, S); else g.arc(R, R, R - 2, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = "#121428"; g.fillRect(0, 0, S, S);
    g.translate(R, R); g.rotate(ang); g.scale(sc, sc); g.translate(-cam.x, -cam.z);
    g.fillStyle = "#1c3f78"; g.fill(this.miniLake);
    g.fillStyle = "#16243a";
    for (const [x, z, rx, rz] of ISLANDS) { g.beginPath(); g.ellipse(x, z, rx, rz, 0, 0, Math.PI * 2); g.fill(); }
    if (this.miniRoads) {
      g.lineCap = "round";
      g.strokeStyle = "rgba(255,255,255,0.16)"; g.lineWidth = 1.6; g.stroke(this.miniRoads[4]);
      g.strokeStyle = "rgba(255,255,255,0.3)"; g.lineWidth = 2.4; g.stroke(this.miniRoads[3]); g.stroke(this.miniRoads[2]);
      g.strokeStyle = "rgba(255,255,255,0.5)"; g.lineWidth = 3.2; g.stroke(this.miniRoads[1]);
      g.strokeStyle = "rgba(255,190,90,0.85)"; g.lineWidth = 4.4; g.stroke(this.miniRoads[0]);
      g.strokeStyle = "rgba(160,170,210,0.25)"; g.lineWidth = 1.2; g.setLineDash([3, 3]); g.stroke(this.miniRail); g.setLineDash([]);
    }
    g.fillStyle = "rgba(200,210,255,0.6)"; g.beginPath(); g.arc(DOME.x, DOME.z, DOME.r, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#ff4f9a"; g.beginPath(); g.arc(CN.x, CN.z, 6, 0, Math.PI * 2); g.fill();
    const ks = Math.max(0.45, S / 240); // marks shrink with the small pixel minimap
    if (exploring) {
      g.fillStyle = "#46dfff";
      for (const p of this.places) { if (p.id === "cn") continue; g.beginPath(); g.arc(p.at[0], p.at[1], (3.2 * ks) / sc, 0, Math.PI * 2); g.fill(); }
      const sel = this.picked && this.places.find((p) => p.id === this.picked);
      if (sel) { g.strokeStyle = "#ff4f9a"; g.lineWidth = (2.4 * ks) / sc; g.beginPath(); g.arc(sel.at[0], sel.at[1], (7 * ks) / sc, 0, Math.PI * 2); g.stroke(); }
      if (this.follow) { const q = this.follow.car.g.position; g.fillStyle = "#ffc457"; g.beginPath(); g.arc(q.x, q.z, (4.5 * ks) / sc, 0, Math.PI * 2); g.fill(); }
    }
    g.restore();
    const u = S / 150;
    if (exploring) {
      // street names once zoomed in, sized to stay readable however small the minimap is drawn
      if (!(this.now - this.miniSizeAt < 1)) { this.miniSize = c.clientWidth || S; this.miniSizeAt = this.now; } // re-measured once a second, not every frame
      const shown = this.miniSize;
      if (range < 190 && !this.pixel) drawMinimapStreetNames(g, this.miniView, Math.round(Math.max(13, (9.5 * S) / shown)), shown < 130 ? 2 : 4);
      // "you are here": a ring pulsing out from the arrow
      const k = this.reduced ? 0.4 : (this.now * 0.7) % 1;
      g.strokeStyle = `rgba(70, 223, 255, ${(0.85 * (1 - k)).toFixed(3)})`;
      g.lineWidth = 2 * u;
      g.beginPath(); g.arc(R, R, (7 + 15 * k) * u, 0, Math.PI * 2); g.stroke();
      // the compass button turns with the view
      if (this.compassEl && Math.abs(ang - (this.compassAng ?? 99)) > 0.003) { this.compassEl.style.transform = `rotate(${ang.toFixed(4)}rad)`; this.compassAng = ang; }
    }
    g.fillStyle = "#fff";
    g.beginPath(); g.moveTo(R, R - 9 * u); g.lineTo(R + 6 * u, R + 7 * u); g.lineTo(R, R + 3 * u); g.lineTo(R - 6 * u, R + 7 * u); g.closePath(); g.fill();
    const na = ang - Math.PI / 2;
    g.font = this.pixel ? `400 ${Math.max(8, Math.round(S * 0.13))}px Silkscreen, monospace` : `600 ${Math.round(S * 0.085)}px system-ui, sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("N", R + Math.cos(na) * (R - S * 0.08), R + Math.sin(na) * (R - S * 0.08));
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener("keydown", this.onKey);
    window.removeEventListener("keyup", this.onKey);
    window.removeEventListener("blur", this.onBlur);
    this.controls?.dispose();
    if (this.labelEls) this.labelEls.replaceChildren();
    this.ro.disconnect();
    this.composer.dispose?.();
    this.renderer.dispose();
  }
}
