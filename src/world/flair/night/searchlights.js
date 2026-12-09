import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/* Two slow searchlights over the Entertainment District, the kind that mark a premiere on King Street West:
   one outside the Princess of Wales Theatre, one at the festival cinema at King and John. Each beam is an open
   cone the vertex shader swings from side to side, the two crossing high over King Street; additive,
   brightest at the lamp and fading into the haze. */

// [lat, lon]: the east lamp leans west and the west lamp leans east, so the beams cross
const LAMPS = [[43.6469, -79.3889], [43.6466, -79.3903]];
const LENGTH = 300;

export const searchlights = {
  id: "searchlights",
  build(kit) {
    const { THREE } = kit;
    const parts = LAMPS.map((_, k) => {
      const g = new THREE.CylinderGeometry(6.5, 0.3, LENGTH, 18, 1, true).translate(0, LENGTH / 2, 0);
      const n = g.attributes.position.count;
      const v = new Float32Array(n), b = new Float32Array(n).fill(k);
      for (let i = 0; i < n; i++) v[i] = g.attributes.position.getY(i) / LENGTH;
      g.setAttribute("aV", new THREE.BufferAttribute(v, 1));
      g.setAttribute("aBeam", new THREE.BufferAttribute(b, 1));
      g.deleteAttribute("uv");
      return g;
    });
    const merged = mergeGeometries(parts); // both beams in one draw call
    const lamps = LAMPS.map(([lat, lon]) => { const [x, z] = kit.fromLatLon(lat, lon); return new THREE.Vector3(x, kit.heightAt(x, z, 0) + 0.4, z); });
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: kit.shared.uTime, uFogDensity: kit.shared.uFogDensity, uLamp: { value: lamps } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute float aV; attribute float aBeam;
        uniform float uTime; uniform vec3 uLamp[2];
        varying float vV; varying vec3 vWorld; varying vec3 vN;
        void main(){
          float k = aBeam;
          float az = (k < 0.5 ? -1.5708 : 1.5708) + 0.8 * sin(uTime * 0.085 + k * 1.9);
          float tilt = 0.36 + 0.12 * sin(uTime * 0.05 + k * 2.6);
          float ct = cos(tilt), st = sin(tilt), ca = cos(az), sa = sin(az);
          vec3 p = vec3(position.x, position.y * ct - position.z * st, position.y * st + position.z * ct);
          vec3 n = vec3(normal.x, normal.y * ct - normal.z * st, normal.y * st + normal.z * ct);
          p = vec3(p.x * ca + p.z * sa, p.y, -p.x * sa + p.z * ca);
          n = vec3(n.x * ca + n.z * sa, n.y, -n.x * sa + n.z * ca);
          vec3 w = p + (k < 0.5 ? uLamp[0] : uLamp[1]);
          vV = aV; vWorld = w; vN = n;
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying float vV; varying vec3 vWorld; varying vec3 vN;
        uniform float uFogDensity;
        void main(){
          vec3 v = normalize(cameraPosition - vWorld);
          float core = pow(abs(dot(normalize(vN), v)), 2.5);
          float along = pow(1.0 - vV, 2.2) * (1.0 + 2.5 * exp(-vV * 60.0));
          float d = length(vWorld - cameraPosition) * uFogDensity * 0.6;
          gl_FragColor = vec4(vec3(0.62, 0.68, 0.85) * core * along * 0.16 * exp(-d * d), 1.0);
        }`,
    });
    const beams = new THREE.Mesh(merged, mat);
    beams.frustumCulled = false;
    return beams;
  },
};
