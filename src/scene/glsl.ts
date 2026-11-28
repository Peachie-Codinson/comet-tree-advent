/** Far-side fade: 1 facing the camera, about 0.25 behind the cone. `a` is the point's turned angle. */
export const facingGLSL = /* glsl */ `
  float facing(float a) { return mix(0.25, 1.0, smoothstep(-0.5, 0.35, cos(a))); }
`;

/** Lit amount at height y, with a soft edge uSoft wide. */
export const litGLSL = /* glsl */ `
  float litAt(float y) { return 1.0 - smoothstep(uLit, uLit + uSoft, y); }
`;

/** Places a camera-facing quad of half-size 1 at the object's origin. */
export const billboardVertex = /* glsl */ `
  uniform float uScale;
  uniform vec3 uOffset; // in view space
  varying vec2 vP;
  void main() {
    vP = position.xy;
    vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    mv.xyz += uOffset;
    mv.xy += position.xy * uScale;
    gl_Position = projectionMatrix * mv;
  }
`;
