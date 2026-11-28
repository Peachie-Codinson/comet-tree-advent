import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  Color,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import { DAYS, motionSpec, palette } from '../config';
import { days } from '../content';
import { angleAt, ornamentDiameter, pointAt, stepHeight, tOf } from '../geometry/helix';
import { useStore } from '../store';
import { tuning, useTuning } from '../tuning';
import { facingGLSL, litGLSL } from './glsl';
import { rt } from './runtime';

const COUNT = DAYS - 1; // day 25 is the comet head

/** Glass orbs: one sphere, 24 instances. Every state in the design's table is decided in the shader. */
export function Ornaments() {
  const helix = useTuning((t) => t.helix);
  const size = useTuning((t) => t.ornament);
  const opened = useStore((s) => s.opened);
  const unlocked = useStore((s) => s.unlocked);
  const mesh = useRef<InstancedMesh>(null);

  const geometry = useMemo(() => {
    const g = new SphereGeometry(0.5, 40, 28);
    const color = new Float32Array(COUNT * 3);
    const info = new Float32Array(COUNT * 4); // day, angle, opened, today
    const c = new Color();
    for (let i = 0; i < COUNT; i++) c.set(days[i].color).toArray(color, i * 3);
    g.setAttribute('aColor', new InstancedBufferAttribute(color, 3));
    g.setAttribute('aInfo', new InstancedBufferAttribute(info, 4));
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  useEffect(() => {
    const m = new Matrix4();
    const q = new Quaternion();
    for (let day = 1; day <= COUNT; day++) {
      const d = ornamentDiameter(helix, size, day);
      m.compose(new Vector3(...pointAt(helix, tOf(day))), q, new Vector3(d, d, d));
      mesh.current!.setMatrixAt(day - 1, m);
    }
    mesh.current!.instanceMatrix.needsUpdate = true;
  }, [helix, size]);

  useEffect(() => {
    const info = geometry.getAttribute('aInfo') as InstancedBufferAttribute;
    for (let day = 1; day <= COUNT; day++) {
      const isOpened = opened.includes(day);
      info.setXYZW(day - 1, day, angleAt(helix, tOf(day)), isOpened ? 1 : 0, day === unlocked && !isOpened ? 1 : 0);
    }
    info.needsUpdate = true;
  }, [geometry, helix, opened, unlocked]);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        uniforms: {
          uLit: { value: 0 },
          uSoft: { value: 0.05 },
          uPhi: { value: 0 },
          uS: { value: 1 },
          uFocus: { value: 1 },
          uPop: { value: 0 },
          uPulse: { value: 1 },
          uRing: { value: 1.5 },
          uMuted: { value: new Color(palette.garlandMuted) },
          uWhite: { value: new Color(palette.spark) },
        },
        vertexShader: /* glsl */ `
          attribute vec3 aColor;
          attribute vec4 aInfo;
          uniform float uLit, uSoft, uPhi, uS, uFocus, uPop;
          varying vec3 vN, vV, vColor;
          varying vec4 vInfo;
          varying float vLit, vFade;
          ${facingGLSL}${litGLSL}
          void main() {
            float near = 1.0 - smoothstep(0.0, 1.0, abs(aInfo.x - uS));
            vec3 p = position * (1.0 + (uFocus - 1.0) * near * (1.0 + 0.35 * uPop));
            vec4 mv = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
            vN = normalize(normalMatrix * normal);
            vV = normalize(-mv.xyz);
            vColor = aColor;
            vInfo = aInfo;
            vLit = litAt((instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).y);
            vFade = facing(aInfo.y + uPhi);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uPulse, uRing;
          uniform vec3 uMuted, uWhite;
          varying vec3 vN, vV, vColor;
          varying vec4 vInfo;
          varying float vLit, vFade;
          void main() {
            vec3 n = normalize(vN);
            float facingAmt = clamp(dot(n, normalize(vV)), 0.0, 1.0);
            float rim = pow(1.0 - facingAmt, 2.2);

            // Lit glass: solid color, a rim that brightens toward the edge, one highlight.
            float spec = pow(clamp(dot(n, normalize(vec3(-0.45, 0.6, 0.66))), 0.0, 1.0), 28.0);
            float shade = 0.5 + 0.5 * n.y * 0.6 + 0.2 * facingAmt;
            float opened = vInfo.z;
            float glow = mix(1.0, 0.62, opened) * mix(1.0, uPulse, vInfo.w);
            vec3 lit = vColor * (0.62 * shade + 2.1 * rim) * glow + uWhite * spec * 0.75 * glow;

            // Opened: a small four-pointed mark inside.
            vec2 q = abs(n.xy);
            float astroid = pow(q.x, 0.6) + pow(q.y, 0.6);
            float mark = (1.0 - smoothstep(0.62, 0.74, astroid)) * opened;
            lit = mix(lit, uWhite * 1.1, mark);

            // Locked: only the edge of the orb shows, as a hollow ring.
            float ring = smoothstep(0.42, 0.6, 1.0 - facingAmt);
            vec3 locked = uMuted * uRing;

            // No multisampling, so the silhouette softens itself.
            float edge = smoothstep(0.0, 0.22, facingAmt);
            float alpha = mix(ring * 0.75, 1.0, vLit) * vFade * edge;
            if (alpha < 0.02) discard;
            gl_FragColor = vec4(mix(locked, lit, vLit), alpha);
          }`,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);

  useFrame(() => {
    const u = material.uniforms;
    u.uLit.value = rt.lit;
    u.uSoft.value = stepHeight(helix) * 0.1;
    u.uPhi.value = rt.phi;
    u.uS.value = rt.s;
    u.uFocus.value = size.focusScale;
    u.uPop.value = rt.pop;
    u.uRing.value = tuning().balance.mutedRing;
    u.uPulse.value = 1 + 0.15 * Math.sin((rt.time * 2 * Math.PI) / motionSpec.pulseSeconds);
  });

  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, material, COUNT]}
      renderOrder={1}
      frustumCulled={false}
      dispose={null}
    />
  );
}
