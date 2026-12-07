import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Group, ShaderMaterial, Vector3 } from 'three';
import { DAYS, motionSpec, palette } from '../config';
import { useStore } from '../store';
import { useTuning } from '../tuning';
import { billboardVertex } from './glsl';
import { flash, heartView, leanOf, starAt, SWAP } from './heart/state';
import { focusOf, rt } from './runtime';

const BURST = 90;

const HEAD_FRAGMENT = /* glsl */ `
  uniform float uFlare, uPulse, uOpened, uTime, uFade;
  uniform vec3 uCore, uHalo, uEmber;
  varying vec2 vP;
  float ray(vec2 p, float wide, float length_) {
    return exp(-abs(p.x) * wide / (0.15 + exp(-abs(p.y) * 2.0)) - abs(p.y) * length_);
  }
  void main() {
    float d = length(vP);
    float cut = smoothstep(1.0, 0.25, d);
    // Ember: small, warm and below the bloom threshold.
    vec3 ember = uEmber * (exp(-d * d * 560.0) * 0.5 + exp(-d * 20.0) * 0.14);
    // Flare: hot yellow-white core, golden halo, four long rays and four short ones.
    vec2 r = vec2(vP.x + vP.y, vP.x - vP.y) * 0.7071;
    float rays = ray(vP, 90.0, 4.2) + ray(vP.yx, 90.0, 5.4) + 0.4 * (ray(r, 120.0, 11.0) + ray(r.yx, 120.0, 11.0));
    float core = exp(-d * d * 620.0) * 2.4;
    float hole = uOpened * (1.0 - smoothstep(0.008, 0.015, abs(d - 0.036))) * 0.8;
    float halo = exp(-d * 9.0) * 0.6 + exp(-d * 3.6) * 0.1;
    float shimmer = 1.0 + 0.06 * sin(uTime * 2.7 + atan(vP.y, vP.x) * 6.0);
    vec3 flare = uCore * (core * (1.0 - hole) + rays * 0.75) + uHalo * halo * shimmer;
    gl_FragColor = vec4(mix(ember, flare * uPulse, uFlare) * cut * uFade, 1.0);
  }`;

/** The star, the comet's head: a dim ember until December 25, then a yellow-white core, a golden halo and a burst. */
export function CometHead() {
  const H = useTuning((t) => t.helix.H);
  const opened = useStore((s) => s.opened.includes(DAYS));
  const dpr = useThree((s) => s.viewport.dpr);
  const height = useThree((s) => s.size.height);

  const uniforms = useMemo(
    () => ({
      uScale: { value: 1 },
      uOffset: { value: new Vector3() },
      uFlare: { value: 0 },
      uPulse: { value: 1 },
      uOpened: { value: 0 },
      uTime: { value: 0 },
      uFade: { value: 1 },
      uCore: { value: new Color(palette.starCore) },
      uHalo: { value: new Color(palette.starHalo) },
      uEmber: { value: new Color(palette.starEmber) },
    }),
    [],
  );

  // Built here rather than as JSX: R3F copies scalar uniforms given as a prop, so later writes are lost.
  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms,
        vertexShader: billboardVertex,
        fragmentShader: HEAD_FRAGMENT,
      }),
    [uniforms],
  );
  useEffect(() => () => material.dispose(), [material]);

  const burstGeometry = useMemo(() => {
    const dir = new Float32Array(BURST * 3);
    const seed = new Float32Array(BURST * 2);
    for (let i = 0; i < BURST; i++) {
      const a = Math.random() * Math.PI * 2;
      const z = Math.random() * 2 - 1;
      const r = Math.sqrt(1 - z * z);
      dir.set([r * Math.cos(a), z, r * Math.sin(a)], i * 3);
      seed.set([Math.random(), Math.random()], i * 2);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(dir, 3));
    g.setAttribute('aSeed', new BufferAttribute(seed, 2));
    return g;
  }, []);

  const burstMaterial = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: {
          uBurst: { value: 0 },
          uFlare: { value: 0 },
          uPx: { value: 1 },
          uCore: { value: new Color(palette.starCore) },
          uHalo: { value: new Color(palette.starHalo) },
        },
        vertexShader: /* glsl */ `
          attribute vec2 aSeed;
          uniform float uBurst, uFlare, uPx;
          uniform vec3 uCore, uHalo;
          varying vec4 vC;
          void main() {
            // One fast burst as the head flares, then a slow drift of embers.
            float life = 2.6 + 2.0 * aSeed.y;
            float age = fract(uBurst / life + aSeed.x * smoothstep(1.2, 3.0, uBurst));
            float reach = mix(2.2, 1.0, smoothstep(0.6, 3.0, uBurst)) * (0.5 + 0.7 * aSeed.y);
            vec3 p = position * reach * (1.0 - pow(1.0 - age, 2.6));
            p.y -= 0.25 * age * age;
            vC = vec4(mix(uCore, uHalo, aSeed.y) * 1.3, uFlare * (1.0 - age) * smoothstep(0.0, 0.06, age));
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = max(1.5, (0.03 + 0.05 * aSeed.x) * uPx / -mv.z);
          }`,
        fragmentShader: /* glsl */ `
          varying vec4 vC;
          void main() {
            float d = length(gl_PointCoord - 0.5) * 2.0;
            gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(1.0, 0.0, d));
          }`,
      }),
    [],
  );
  useEffect(
    () => () => {
      burstGeometry.dispose();
      burstMaterial.dispose();
    },
    [burstGeometry, burstMaterial],
  );

  const group = useRef<Group>(null);
  useFrame(({ camera }) => {
    const near = focusOf(DAYS, useStore.getState().loop);
    // Going in to the heart, the star flares until it fills the screen, and is gone at the swap.
    const e = heartView();
    const f = flash(e);
    group.current!.visible = e < 0.999;
    // The star leans in with the tree.
    group.current!.position.set(...starAt(H, leanOf(e)));
    uniforms.uScale.value = 2.4 * (1 + 0.25 * near + 0.15 * near * rt.pop) * (1 + 7 * f * f);
    uniforms.uFlare.value = rt.flare;
    // Past the swap only the flare is left, dying away around the heart.
    const fade = e < SWAP ? 1 + 1.5 * f : 2.5 * f;
    uniforms.uFade.value = fade;
    uniforms.uTime.value = rt.time;
    uniforms.uOpened.value = opened ? 1 : 0;
    uniforms.uPulse.value = opened ? 0.82 : 1 + 0.15 * Math.sin((rt.time * 2 * Math.PI) / motionSpec.pulseSeconds);
    const b = burstMaterial.uniforms;
    b.uBurst.value = rt.burst;
    b.uFlare.value = rt.flare * (1 - f);
    b.uPx.value = height * dpr * 0.5 * camera.projectionMatrix.elements[5];
  });

  return (
    <group ref={group} position={[0, H, 0]}>
      <mesh material={material} renderOrder={5} frustumCulled={false}>
        <planeGeometry args={[2, 2]} />
      </mesh>
      <points geometry={burstGeometry} material={burstMaterial} renderOrder={6} frustumCulled={false} />
    </group>
  );
}
