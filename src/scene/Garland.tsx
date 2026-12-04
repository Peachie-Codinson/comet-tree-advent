import { useFrame, useThree } from '@react-three/fiber';
import { MeshLineGeometry, MeshLineMaterial } from 'meshline';
import { useEffect, useMemo, useRef } from 'react';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Group, ShaderMaterial, Vector2, Vector3 } from 'three';
import { DAYS, palette } from '../config';
import { gap } from '../geometry/carousel';
import { angleAt, heightAt, ornamentBoost, ornamentDiameter, pointAt, sampleCurve, sOf, stepHeight, tOf } from '../geometry/helix';
import { tuning, useTuning } from '../tuning';
import { billboardVertex, facingGLSL, litGLSL } from './glsl';
import { useStore } from '../store';
import { rt } from './runtime';

const SAMPLES = 1000;

/** The comet's tail: a tapered line, its tinsel, and the spark at the lit end. */
export function Garland() {
  return (
    <>
      <Line />
      <Tinsel />
      <Spark />
    </>
  );
}

function Line() {
  const helix = useTuning((t) => t.helix);
  const garland = useTuning((t) => t.garland);
  const size = useThree((s) => s.size);

  const geometry = useMemo(() => {
    const g = new MeshLineGeometry();
    const tail = garland.tailWidth / garland.headWidth;
    g.setPoints(sampleCurve(helix, SAMPLES).flat() as unknown as Float32Array, (p) => tail + (1 - tail) * p ** garland.swell);
    return g;
  }, [helix, garland.tailWidth, garland.headWidth, garland.swell]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const uniforms = useMemo(
    () => ({
      uLit: { value: 0 },
      uSoft: { value: 0 },
      uPhi: { value: 0 },
      uH: { value: 0 },
      uN: { value: 0 },
      uOver: { value: 0 },
      uMutedAlpha: { value: 0.3 },
      uMuted: { value: new Color(palette.garlandMuted) },
      uGold: { value: new Color(palette.garlandLit) },
      uTime: { value: 0 },
    }),
    [],
  );

  const material = useMemo(() => {
    const m = new MeshLineMaterial({ resolution: new Vector2(1, 1), lineWidth: 1 });
    m.transparent = true;
    m.depthWrite = false;
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      // Widths in world units, and equal on both axes whatever the aspect ratio.
      shader.vertexShader = shader.vertexShader.replace(
        'if (sizeAttenuation == 0.)',
        'normal.xy *= vec2(projectionMatrix[0][0], projectionMatrix[1][1]) * aspect;\n    if (sizeAttenuation == 0.)',
      );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          'varying vec2 vUV;',
          `varying vec2 vUV;
          uniform float uLit, uSoft, uPhi, uH, uN, uOver, uTime, uMutedAlpha;
          uniform vec3 uMuted, uGold;
          ${facingGLSL}${litGLSL}`,
        )
        .replace(
          'vec4 diffuseColor = vColor;',
          `float t = mix(-uOver, 1.0, vCounters);
          float lit = litAt(t * uH);
          float a = 6.2831853 * uN * t + uPhi;
          float edge = 1.0 - abs(vUV.y * 2.0 - 1.0);
          float body = smoothstep(0.0, 0.55, edge);
          float core = smoothstep(0.35, 1.0, edge);
          float shimmer = 0.9 + 0.1 * sin(t * 260.0 - uTime * 2.2);
          vec3 gold = uGold * (1.0 + 0.9 * core) * shimmer;
          float fade = facing(a) * smoothstep(-uOver, -uOver * 0.1, t);
          vec4 diffuseColor = vec4(mix(uMuted, gold, lit), mix(uMutedAlpha, 0.95, lit) * body * fade);`,
        );
    };
    return m;
  }, [uniforms]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame(() => {
    uniforms.uLit.value = rt.lit;
    uniforms.uSoft.value = stepHeight(helix) * 0.1;
    uniforms.uPhi.value = rt.phi;
    uniforms.uH.value = helix.H;
    uniforms.uN.value = helix.N;
    uniforms.uOver.value = helix.overshoot;
    uniforms.uMutedAlpha.value = tuning().balance.mutedGarland;
    uniforms.uTime.value = rt.time;
    material.lineWidth = garland.headWidth;
    material.resolution.set(size.width, size.height);
  });

  return <mesh geometry={geometry} material={material} renderOrder={2} frustumCulled={false} />;
}

/** About 1,500 points scattered just off the line. They twinkle, and light with the garland. */
function Tinsel() {
  const helix = useTuning((t) => t.helix);
  const { sparkles, sparkleSpread } = useTuning((t) => t.garland);
  const dpr = useThree((s) => s.viewport.dpr);
  const height = useThree((s) => s.size.height);

  const geometry = useMemo(() => {
    const pos = new Float32Array(sparkles * 3);
    const info = new Float32Array(sparkles * 3); // angle, seed, size
    for (let i = 0; i < sparkles; i++) {
      // Denser low down, where the garland is longest.
      const t = -helix.overshoot + (1 + helix.overshoot) * (1 - Math.sqrt(1 - ((i + Math.random()) / sparkles) * 0.97));
      const p = pointAt(helix, t);
      for (let k = 0; k < 3; k++) {
        const gauss = Math.random() + Math.random() + Math.random() - 1.5;
        pos[i * 3 + k] = p[k] + gauss * sparkleSpread * (1 - 0.6 * Math.max(0, t));
      }
      info.set([angleAt(helix, t), Math.random(), 0.5 + Math.random() ** 3], i * 3);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('aInfo', new BufferAttribute(info, 3));
    return g;
  }, [helix, sparkles, sparkleSpread]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: {
          uLit: { value: 0 },
          uSoft: { value: 0.05 },
          uPhi: { value: 0 },
          uTime: { value: 0 },
          uPx: { value: 1 },
          uGold: { value: new Color(palette.garlandLit) },
          uWhite: { value: new Color(palette.garlandGlint) },
          uMuted: { value: new Color(palette.garlandMuted) },
        },
        vertexShader: /* glsl */ `
          attribute vec3 aInfo;
          uniform float uLit, uSoft, uPhi, uTime, uPx;
          uniform vec3 uGold, uWhite, uMuted;
          varying vec4 vC;
          ${facingGLSL}${litGLSL}
          void main() {
            float lit = litAt(position.y);
            float tw = 0.5 + 0.5 * sin(uTime * (1.2 + 3.0 * aInfo.y) + aInfo.y * 40.0);
            tw *= tw;
            vec3 gold = mix(uGold, uWhite, aInfo.y) * (0.45 + 1.6 * tw);
            vC = vec4(mix(uMuted, gold, lit), mix(0.16, 0.85, lit) * facing(aInfo.x + uPhi) * mix(0.5 + 0.5 * tw, 1.0, 1.0 - lit));
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = max(1.5, aInfo.z * 0.075 * uPx / -mv.z);
          }`,
        fragmentShader: /* glsl */ `
          varying vec4 vC;
          void main() {
            float d = length(gl_PointCoord - 0.5) * 2.0;
            gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(1.0, 0.1, d));
          }`,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ camera }) => {
    const u = material.uniforms;
    u.uLit.value = rt.lit;
    u.uSoft.value = stepHeight(helix) * 0.1;
    u.uPhi.value = rt.phi;
    u.uTime.value = rt.time;
    u.uPx.value = height * dpr * 0.5 * camera.projectionMatrix.elements[5];
  });

  return <points geometry={geometry} material={material} renderOrder={3} frustumCulled={false} />;
}

const SPARK_FRAGMENT = /* glsl */ `
  uniform float uGlow;
  uniform vec3 uColor;
  varying vec2 vP;
  void main() {
    float d = length(vP);
    float g = exp(-d * d * 60.0) * 2.2 + exp(-d * 5.5) * 0.42;
    vec2 q = abs(vP);
    g += exp(-q.x * 70.0 - q.y * 5.0) * 0.5 + exp(-q.y * 70.0 - q.x * 5.0) * 0.5;
    gl_FragColor = vec4(uColor * g * uGlow * smoothstep(1.0, 0.7, d), 1.0);
  }`;

/** The flickering light at P(t_d). */
function Spark() {
  const group = useRef<Group>(null);
  const helix = useTuning((t) => t.helix);
  const size = useTuning((t) => t.ornament);
  const uniforms = useMemo(
    () => ({ uScale: { value: 0.55 }, uOffset: { value: new Vector3() }, uGlow: { value: 1 }, uColor: { value: new Color(palette.garlandGlint) } }),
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
        fragmentShader: SPARK_FRAGMENT,
      }),
    [uniforms],
  );
  useEffect(() => () => material.dispose(), [material]);

  useFrame(() => {
    const t = rt.lit / helix.H;
    const p = pointAt(helix, Math.min(1, Math.max(-helix.overshoot, t)));
    group.current!.position.set(...p);
    // Off before day 1, and handed over to the comet head at the very top.
    const on = t < -helix.overshoot ? 0 : 1 - rt.flare;
    const flicker = 1 + 0.16 * Math.sin(rt.time * 17) * Math.sin(rt.time * 7.3) + 0.08 * Math.sin(rt.time * 31);
    const a = angleAt(helix, t) + rt.phi;
    const c = Math.min(1, Math.max(0, (Math.cos(a) + 0.5) / 0.85));
    uniforms.uGlow.value = on * flicker * (0.25 + 0.75 * c * c * (3 - 2 * c));
    // Landed on an ornament, it sits as a glint on the rim instead of inside the glass.
    const day = Math.round(sOf(t));
    const landed = Math.max(0, 1 - Math.abs(rt.lit - heightAt(helix, tOf(day))) * 12) * (day < DAYS ? 1 : 0);
    const boost = ornamentBoost(size, rt.aspect);
    const focus = 1 + (boost.focus(size.focusScale) - 1) * Math.max(0, 1 - gap(rt.s, day, useStore.getState().loop)) * (1 - rt.drift);
    const r = (ornamentDiameter(helix, size, day) / 2) * boost.rest * focus * landed;
    uniforms.uOffset.value.set(r * 0.68, r * 0.68, r);
  });

  return (
    <group ref={group}>
      <mesh material={material} renderOrder={4} frustumCulled={false}>
        <planeGeometry args={[2, 2]} />
      </mesh>
    </group>
  );
}
