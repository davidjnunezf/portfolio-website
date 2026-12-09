// Small GLSL helpers shared by the night-time flair modules.
export const HSV = /* glsl */ `
vec3 hsv(float h, float s, float v){ vec3 k = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); return v * mix(vec3(1.0), k, s); }`;

// Additive glow materials fade into the fog instead of tinting toward it.
export const FOG_FADE = /* glsl */ `
uniform float uFogDensity;
float fogFade(vec3 w){ float d = length(w - cameraPosition) * uFogDensity; return exp(-d * d); }`;
