/* Fireworks over the Inner Harbour, between the waterfront and the islands. Every 40 to 60 seconds a short
   volley of shells climbs from the water and bursts: additive particles whose paths the vertex shader works
   out from launch time alone, so the CPU only writes a few uniforms per volley. The lake mirrors each burst.
   Nothing fires when the visitor prefers reduced motion. */

const SHELLS = 8; // bursts in flight at once
const RISE = 1.3; // seconds from the water to the burst
const LIFE = 4.2; // seconds a burst stays lit
const COLOURS = [[1.0, 0.25, 0.2], [1.0, 0.75, 0.3], [0.35, 1.0, 0.45], [0.3, 0.55, 1.0], [1.0, 0.35, 0.85], [0.9, 0.9, 1.0], [0.7, 0.35, 1.0], [0.25, 0.95, 1.0]];

const VERT = /* glsl */ `
attribute vec3 aDir; attribute vec4 aInfo; // aInfo: shell, random, mirrored, role (0 star, 1 flash, 2 and 3 the star's trail)
uniform float uNow; uniform float uPx; uniform vec4 uShell[${SHELLS}]; uniform vec4 uTint[${SHELLS}];
uniform float uFogDensity;
varying vec3 vColor; varying float vFlash;
void main(){
  int s = int(aInfo.x + 0.5);
  vec4 sh = uShell[s], tint = uTint[s];
  float age = uNow - sh.w, r = aInfo.y, mirror = aInfo.z, role = aInfo.w, flash = step(0.5, role) * step(role, 1.5);
  float lag = role > 1.5 ? (role - 1.0) * 0.07 : 0.0; // trail points: where the star was a moment ago
  vec3 o = sh.xyz, p;
  float a = 0.0, size = 0.0;
  vec3 col = tint.rgb;
  if (age < 0.0 || age > ${(RISE + LIFE).toFixed(2)}) {
    p = vec3(0.0, -999.0, 0.0);
  } else if (age < ${RISE.toFixed(2)}) {
    // the rising shell: a few stars make a short fading trail behind the head
    float u = age / ${RISE.toFixed(2)}, head = 1.0 - (1.0 - u) * (1.0 - u);
    float behind = r / 0.14 * 0.07;
    p = vec3(o.x + sin(age * 9.0 + r) * 0.15 * u, o.y * max(head - behind, 0.0), o.z);
    a = (r < 0.14 && role < 0.5) ? (1.0 - r / 0.14) * 0.9 : 0.0;
    col = vec3(1.0, 0.75, 0.45);
    size = 9.0;
  } else {
    float e = age - ${RISE.toFixed(2)};
    if (flash > 0.5) {
      p = o; a = exp(-e * 7.0) * 0.55; size = 110.0; col = mix(vec3(1.0, 0.9, 0.8), tint.rgb, 0.4);
    } else {
      // stars fly out, slow down in the air and droop under gravity
      float born = step(lag, e); // a trail point shows once its star has moved on
      e = max(e - lag, 0.0);
      float drag = 1.9, spread = tint.w * (0.8 + 0.25 * r);
      p = o + aDir * spread * (1.0 - exp(-e * drag)) - vec3(0.0, 0.5 * e * e + 0.4 * e, 0.0);
      float fade = 1.0 - smoothstep(${(LIFE * 0.5).toFixed(2)}, ${LIFE.toFixed(2)} - r * 0.7, e);
      float twinkle = e > 1.8 ? step(0.3, fract(e * 9.0 + r * 13.0)) : 1.0;
      // packed tight at first, so each star starts dim and brightens as the shell opens
      a = fade * twinkle * born * mix(0.12, 1.0, smoothstep(0.05, 0.6, e));
      // white-hot at first, then the shell's colour; every third star is the second, golden colour
      vec3 c2 = fract(r * 3.0) < 0.33 ? vec3(1.0, 0.8, 0.45) : tint.rgb;
      col = mix(vec3(1.2, 1.15, 1.05), c2, smoothstep(0.0, 0.35, e));
      size = mix(15.0, 10.0, smoothstep(0.0, 2.5, e));
      if (role > 1.5) { a *= role < 2.5 ? 0.5 : 0.25; size *= role < 2.5 ? 0.8 : 0.65; }
    }
  }
  if (mirror > 0.5) { p.y = -p.y - 0.6; a *= 0.22; }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float d = -mv.z * uFogDensity;
  vColor = col * a * 2.6 * exp(-d * d * 0.5); vFlash = flash;
  gl_PointSize = a > 0.0 ? clamp(uPx * size * 60.0 / -mv.z, 1.6, flash > 0.5 ? 90.0 : 28.0) : 0.0;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `
varying vec3 vColor; varying float vFlash;
void main(){
  vec2 c = gl_PointCoord - 0.5; float d2 = dot(c, c);
  gl_FragColor = vec4(vColor * (vFlash > 0.5 ? exp(-d2 * 28.0) : exp(-d2 * 26.0)) * step(d2, 0.25), 1.0);
}`;

export const fireworks = {
  id: "harbour-fireworks",
  build(kit) {
    const { THREE, rand } = kit;
    this.kit = kit;
    const stars = kit.mobile ? 80 : 160;
    const per = stars * 3 + 1; // each star with two trail points, plus one flash sprite per shell
    const n = SHELLS * per * 2; // and every point again, mirrored in the lake
    const dir = new Float32Array(n * 3), info = new Float32Array(n * 4);
    let k = 0;
    for (const m of [0, 1]) for (let s = 0; s < SHELLS; s++) {
      for (let i = 0; i < stars; i++) {
        // even spread over a sphere, with some stars a little short so the shell has depth
        const y = 1 - (2 * (i + 0.5)) / stars, rr = Math.sqrt(Math.max(0, 1 - y * y)), th = i * 2.39996 + s;
        const len = 0.75 + 0.25 * rand(), r = rand();
        for (const role of [0, 2, 3]) { dir.set([Math.cos(th) * rr * len, y * len, Math.sin(th) * rr * len], k * 3); info.set([s, r, m, role], k * 4); k++; }
      }
      info.set([s, 0.5, m, 1], k * 4); k++;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute("aDir", new THREE.BufferAttribute(dir, 3));
    geo.setAttribute("aInfo", new THREE.BufferAttribute(info, 4));
    this.shell = Array.from({ length: SHELLS }, () => new THREE.Vector4(0, 0, 0, -99));
    this.tint = Array.from({ length: SHELLS }, () => new THREE.Vector4(1, 1, 1, 10));
    this.uNow = { value: 0 };
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      uniforms: { uNow: this.uNow, uPx: kit.shared.uPx, uFogDensity: kit.shared.uFogDensity, uShell: { value: this.shell }, uTint: { value: this.tint } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.next = 18 + rand() * 8; // the first volley comes soon after the page opens
    this.until = 0;
    this.slot = 0;
    return this.points;
  },
  // a volley: three to six shells over a few seconds, spread along the harbour
  volley(t) {
    const { rand, shoreAt } = this.kit;
    const count = 4 + Math.floor(rand() * 4);
    let at = t;
    for (let j = 0; j < count; j++) {
      const x = -40 + rand() * 220, z = Math.max(shoreAt(x) + 14, 122) + rand() * 26;
      const s = this.shell[this.slot], c = COLOURS[Math.floor(rand() * COLOURS.length)];
      s.set(x, 34 + rand() * 26, z, at);
      this.tint[this.slot].set(c[0], c[1], c[2], 12 + rand() * 7);
      this.slot = (this.slot + 1) % SHELLS;
      at += 0.3 + rand() * 0.8;
    }
    this.until = at + RISE + LIFE;
  },
  update(t, dt, city) {
    if (city.reduced) { this.points.visible = false; return; }
    if (city.nightForce?.fire) { city.nightForce.fire = false; this.next = t; }
    if (t >= this.next) { this.volley(t); this.next = t + 40 + this.kit.rand() * 20; }
    this.uNow.value = t;
    this.points.visible = t < this.until;
  },
};
