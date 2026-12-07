import { type Material, Object3D } from 'three';

/** How much of the tree shows, 1 to 0: it fades as the camera goes in to the heart. Shared by every material. */
export const treeFade = { value: 1 };

/**
 * Teaches a material to fade with the tree: its final color (and alpha) is scaled by treeFade. Works for
 * the tree's own shaders and for built-in materials, keeping any shader changes they already make.
 */
function fadeable(m: Material) {
  if (m.userData.treeFade) return;
  m.userData.treeFade = true;
  const before = m.onBeforeCompile;
  const key = m.customProgramCacheKey();
  m.onBeforeCompile = (shader, renderer) => {
    before.call(m, shader, renderer);
    shader.uniforms.uTreeFade = treeFade;
    const src = shader.fragmentShader;
    const end = src.lastIndexOf('}');
    shader.fragmentShader = `uniform float uTreeFade;\n${src.slice(0, end)}  gl_FragColor *= uTreeFade;\n${src.slice(end)}`;
  };
  m.customProgramCacheKey = () => `${key}|treeFade`;
  m.needsUpdate = true;
}

/** Every material under a group, made fadeable. Cheap to call again: materials already done are skipped. */
export function fadeAll(group: Object3D) {
  group.traverse((o) => {
    const m = (o as { material?: Material | Material[] }).material;
    if (Array.isArray(m)) m.forEach(fadeable);
    else if (m) fadeable(m);
  });
}
