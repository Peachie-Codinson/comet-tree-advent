import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Color, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { DAYS, motionSpec, palette } from '../config';
import { days } from '../content';
import { angleAt, ornamentBoost, ornamentDiameter, pointAt, radiusAt, stepHeight, tOf } from '../geometry/helix';
import { prefersReducedMotion } from '../reducedMotion';
import type { OrnamentShape } from '../schema';
import { wrapPos } from '../geometry/carousel';
import { useStore } from '../store';
import { tuning, useTuning } from '../tuning';
import { facingGLSL, litGLSL } from './glsl';
import { ornamentFor, ornamentModel } from './ornamentShapes';
import { rt } from './runtime';

const COUNT = DAYS - 1; // day 25 is the comet head

/** Each ornament hangs from its loop and swings like a pendulum: about 1.1 swings a second, settling in a few. */
const SWING_K = (2 * Math.PI * 1.1) ** 2;
const SWING_DAMP = 1.5;
/** How hard the tree's change of spin throws the ornaments, and the breeze when it is still. */
const SWING_THROW = 0.09;
const BREEZE = 1.3;
const MAX_SWING = 0.6;

const VERTEX = /* glsl */ `
  attribute vec3 aColor;
  attribute vec4 aInfo;   // day, angle, opened, today
  attribute vec3 aDesign; // pattern, markable, height of the loop
  attribute float aPart;
  attribute float aFav;
  varying float vFav;
  uniform float uLit, uSoft, uPhi, uS, uS0, uFade, uFocus, uPop, uLoop;
  varying vec3 vN, vV, vColor, vPos;
  varying vec4 vInfo;
  varying vec2 vDesign;
  varying float vLit, vFade, vPart;
  ${facingGLSL}${litGLSL}
  float nearTo(float s) {
    float away = abs(aInfo.x - s);
    if (uLoop > 0.5) away = min(away, ${DAYS.toFixed(1)} - away); // around the loop, either way
    return 1.0 - smoothstep(0.0, 1.0, away);
  }
  void main() {
    // Across a short turn the focus fades from the day it left to the day it is going to.
    float near = mix(nearTo(uS0), nearTo(uS), uFade);
    // The centered ornament grows from its loop, so it stays hanging from the garland.
    vec3 loop = vec3(0.0, aDesign.z, 0.0);
    vec3 p = loop + (position - loop) * (1.0 + (uFocus - 1.0) * near * (1.0 + 0.35 * uPop));
    vec4 mv = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
    vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
    vV = normalize(-mv.xyz);
    vColor = aColor;
    vInfo = aInfo;
    vDesign = aDesign.xy;
    vPart = aPart;
    vFav = aFav;
    vPos = position;
    vLit = litAt((instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).y);
    vFade = facing(aInfo.y + uPhi);
    gl_Position = projectionMatrix * mv;
  }`;

const FRAGMENT = /* glsl */ `
  uniform float uPulse, uRing;
  uniform vec3 uMuted, uWhite;
  varying vec3 vN, vV, vColor, vPos;
  varying vec4 vInfo;
  varying vec2 vDesign;
  varying float vLit, vFade, vPart, vFav;

  const vec3 SNOW = vec3(0.86, 0.9, 1.0);
  const vec3 DARK = vec3(0.1, 0.09, 0.14);
  const vec3 GOLD = vec3(1.0, 0.78, 0.38);

  // 0 or 1 in alternating bands of x, with edges softened to a pixel (there is no multisampling).
  float bands(float x) {
    float tri = abs(fract(x) - 0.5) * 2.0;
    float w = fwidth(x) * 2.0 + 0.001;
    return smoothstep(0.5 - w, 0.5 + w, tri);
  }

  vec3 surface() {
    if (vPart > 2.5) return GOLD * 0.8; // gold, and glint before it is seen
    if (vPart > 1.5) return DARK;
    if (vPart > 0.5) return SNOW * 0.55;
    vec3 p = vPos;
    float around = atan(p.x, p.z) / 6.2831853;
    float d = vDesign.x;
    if (d < 0.5) return vColor;
    if (d < 1.5) return mix(vColor, SNOW * 0.6, bands(p.y * 5.0));
    if (d < 2.5) {
      vec2 g = vec2(around * 12.0, p.y * 5.5 + 0.5);
      float r = length(fract(g) - 0.5);
      float w = fwidth(r) + 0.001;
      return mix(vColor, SNOW * 0.7, 1.0 - smoothstep(0.3 - w, 0.3 + w, r));
    }
    if (d < 3.5) return mix(vColor, SNOW * 0.6, bands(around * 4.0 + p.y * 2.2));
    if (d < 4.5) {
      float y = abs(p.y + 0.03);
      float w = fwidth(y) + 0.001;
      vec3 c = mix(vColor, SNOW * 0.6, 1.0 - smoothstep(0.075 - w, 0.075 + w, y));
      return mix(c, GOLD * 0.8, (1.0 - smoothstep(0.1 - w, 0.1 + w, y)) * smoothstep(0.075 - w, 0.075 + w, y));
    }
    if (d < 5.5) return mix(vColor, vColor * 0.5, bands(around * 8.0));
    return mix(SNOW * 0.55, vColor, bands((p.x * 0.8 + p.y) * 6.0));
  }

  void main() {
    float opened = vInfo.z;
    // Pieces of the seen mark wait hidden until the day is read.
    if (vPart > 4.5 && opened < 0.5) discard;
    vec3 n = normalize(vN);
    float facingAmt = clamp(dot(n, normalize(vV)), 0.0, 1.0);
    float rim = pow(1.0 - facingAmt, 2.2);

    // Lit glass: color, a rim that brightens toward the edge, one highlight.
    vec3 base = surface();
    float spec = pow(clamp(dot(n, normalize(vec3(-0.45, 0.6, 0.66))), 0.0, 1.0), 28.0);
    float shade = 0.5 + 0.5 * n.y * 0.6 + 0.2 * facingAmt;
    float glow = mix(1.0, 0.62, opened) * mix(1.0, uPulse, vInfo.w);
    vec3 lit = base * (0.62 * shade + 2.1 * rim) * glow + uWhite * spec * 0.75 * glow;

    // Opened: a small four-pointed mark inside the baubles.
    vec2 q = abs(n.xy);
    float astroid = pow(q.x, 0.6) + pow(q.y, 0.6);
    float mark = (1.0 - smoothstep(0.62, 0.74, astroid)) * opened * vDesign.y * step(vPart, 0.5);
    lit = mix(lit, uWhite * 1.1, mark);

    // Every other shape's mark: its glint trim and seen pieces shine a warm white.
    float shine = opened * step(3.5, vPart);
    lit = mix(lit, mix(GOLD, uWhite, 0.55) * (1.05 + 0.5 * facingAmt + 0.6 * rim), shine);

    // A favourite wears a gold halo round its edge.
    lit = mix(lit, GOLD * 1.35, smoothstep(0.25, 0.85, 1.0 - facingAmt) * 0.85 * vFav);

    // Locked: only the outline shows, as a hollow ring.
    float ring = smoothstep(0.42, 0.6, 1.0 - facingAmt);
    vec3 locked = uMuted * uRing;

    // No multisampling, so the silhouette softens itself.
    float edge = smoothstep(0.0, 0.22, facingAmt);
    float alpha = mix(ring * 0.75, 1.0, vLit) * vFade * edge;
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(mix(locked, lit, vLit), alpha);
  }`;

/** Which days hang which shape, with each day's pattern. */
const GROUPS = (() => {
  const groups = new Map<OrnamentShape, { day: number; pattern: number }[]>();
  for (let day = 1; day <= COUNT; day++) {
    const { shape, pattern } = ornamentFor(day, days[day - 1]);
    if (!groups.has(shape)) groups.set(shape, []);
    groups.get(shape)!.push({ day, pattern });
  }
  return [...groups];
})();
/** Where each day sits: its mesh and its instance in that mesh. */
const SLOT = new Map<number, { shape: OrnamentShape; index: number }>();
for (const [shape, list] of GROUPS) list.forEach(({ day }, index) => SLOT.set(day, { shape, index }));

/**
 * Glass ornaments in eight shapes, hanging from their loops. Every state in the design's table is
 * decided in the shader; the swing is a damped pendulum per ornament, stepped here each frame.
 */
export function Ornaments() {
  const helix = useTuning((t) => t.helix);
  const size = useTuning((t) => t.ornament);
  const meshes = useRef(new Map<OrnamentShape, InstancedMesh>());

  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        uniforms: {
          uLit: { value: 0 },
          uSoft: { value: 0.05 },
          uPhi: { value: 0 },
          uS: { value: 1 },
          uS0: { value: 1 },
          uFade: { value: 1 },
          uLoop: { value: 0 },
          uFocus: { value: 1 },
          uPop: { value: 0 },
          uPulse: { value: 1 },
          uRing: { value: 1.5 },
          uMuted: { value: new Color(palette.garlandMuted) },
          uWhite: { value: new Color(palette.spark) },
        },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);

  // Swing angles along the garland (t) and away from the trunk (r), and their speeds, per day.
  const swing = useMemo(
    () => ({
      t: new Float32Array(COUNT + 1),
      r: new Float32Array(COUNT + 1),
      vt: new Float32Array(COUNT + 1),
      vr: new Float32Array(COUNT + 1),
      phase: Float32Array.from({ length: COUNT + 1 }, () => Math.random() * 100),
      spin: 0,
      phi: rt.phi,
    }),
    [],
  );

  const scratch = useMemo(
    () => ({ m: new Matrix4(), q: new Quaternion(), face: new Quaternion(), axis: new Vector3(), pos: new Vector3(), s: new Vector3(), up: new Vector3(0, 1, 0) }),
    [],
  );

  useFrame((_, delta) => {
    const u = material.uniforms;
    u.uLit.value = rt.lit;
    u.uSoft.value = stepHeight(helix) * 0.1;
    u.uPhi.value = rt.phi;
    const loop = useStore.getState().loop;
    u.uS.value = loop ? wrapPos(rt.s) : rt.s;
    u.uS0.value = loop ? wrapPos(rt.sFrom) : rt.sFrom;
    u.uFade.value = rt.fade;
    u.uLoop.value = loop ? 1 : 0;
    const boost = ornamentBoost(size, rt.aspect);
    // In drift nothing is centered: every ornament rests at its own size.
    u.uFocus.value = 1 + (boost.focus(size.focusScale) - 1) * (1 - rt.drift);
    u.uPop.value = rt.pop;
    u.uRing.value = tuning().balance.mutedRing;
    // The new day breathes brighter, so it is easy to find.
    u.uPulse.value = 1 + 0.3 * Math.sin((rt.time * 2 * Math.PI) / motionSpec.pulseSeconds);

    // The swing. Frames after a pause (a card on top) count as one short step.
    const dt = Math.min(delta, 1 / 30);
    const amount = prefersReducedMotion() ? 0 : size.wobble;
    // The tree's spin over the real frame time, even when the step itself is cut short.
    // Whole turns are taken out: the tree can be set round by a full turn, unseen, between modes.
    const turned = rt.phi - swing.phi - 2 * Math.PI * Math.round((rt.phi - swing.phi) / (2 * Math.PI));
    const spin = delta > 0 ? turned / delta : 0;
    swing.phi = rt.phi;
    const smooth = swing.spin + (spin - swing.spin) * Math.min(1, dt * 20);
    const kick = smooth - swing.spin; // change of spin this frame: the tree turning throws them sideways
    swing.spin = smooth;
    const steps = Math.max(1, Math.ceil(dt * 240));
    const h = dt / steps;

    const { m, q, face, axis, pos, s, up } = scratch;
    for (let day = 1; day <= COUNT; day++) {
      const t = tOf(day);
      if (amount > 0) {
        swing.vt[day] -= kick * radiusAt(helix, t) * SWING_THROW * amount;
        const ph = swing.phase[day];
        for (let i = 0; i < steps; i++) {
          const bt = BREEZE * amount * Math.sin(rt.time * 0.9 + ph) * 0.5;
          const br = BREEZE * amount * Math.sin(rt.time * 0.63 + ph * 1.7) * 0.35;
          swing.vt[day] += (-SWING_K * swing.t[day] - SWING_DAMP * swing.vt[day] + bt) * h;
          swing.vr[day] += (-SWING_K * swing.r[day] - SWING_DAMP * swing.vr[day] + br) * h;
          swing.t[day] = Math.max(-MAX_SWING, Math.min(MAX_SWING, swing.t[day] + swing.vt[day] * h));
          swing.r[day] = Math.max(-MAX_SWING, Math.min(MAX_SWING, swing.r[day] + swing.vr[day] * h));
        }
      } else {
        swing.t[day] = swing.r[day] = swing.vt[day] = swing.vr[day] = 0;
      }

      // Face out from the trunk, then tilt about the loop at the top.
      const slot = SLOT.get(day)!;
      const mesh = meshes.current.get(slot.shape);
      if (!mesh) continue;
      const a = angleAt(helix, t);
      const model = ornamentModel(slot.shape);
      const d = ornamentDiameter(helix, size, day) * boost.rest * model.scale;
      // The loop sits on the garland and the ornament hangs below it.
      const hang = model.top * d;
      // Swing direction in the tree's frame: along the garland's tangent and outward.
      const dx = swing.t[day] * Math.cos(a) + swing.r[day] * Math.sin(a);
      const dz = -swing.t[day] * Math.sin(a) + swing.r[day] * Math.cos(a);
      const angle = Math.hypot(dx, dz);
      if (angle > 1e-5) q.setFromAxisAngle(axis.set(-dz, 0, dx).divideScalar(angle), angle);
      else q.identity();
      face.setFromAxisAngle(up, a);
      const [x, y, z] = pointAt(helix, t);
      pos.set(0, -hang, 0).applyQuaternion(q).add(s.set(x, y, z));
      m.compose(pos, q.multiply(face), s.set(d, d, d));
      mesh.setMatrixAt(slot.index, m);
    }
    for (const mesh of meshes.current.values()) mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      {GROUPS.map(([shape, list]) => (
        <ShapeMesh
          key={shape}
          shape={shape}
          list={list}
          material={material}
          onMesh={(mesh) => {
            if (mesh) meshes.current.set(shape, mesh);
            else meshes.current.delete(shape);
          }}
        />
      ))}
    </>
  );
}

interface ShapeMeshProps {
  shape: OrnamentShape;
  list: { day: number; pattern: number }[];
  material: ShaderMaterial;
  onMesh(mesh: InstancedMesh | null): void;
}

/** All the ornaments of one shape, as one instanced mesh. */
function ShapeMesh({ shape, list, material, onMesh }: ShapeMeshProps) {
  const helix = useTuning((t) => t.helix);
  const opened = useStore((s) => s.opened);
  const unlocked = useStore((s) => s.unlocked);
  const favs = useStore((s) => s.favs);

  const geometry = useMemo(() => {
    const model = ornamentModel(shape);
    const g = model.geometry.clone();
    const color = new Float32Array(list.length * 3);
    const design = new Float32Array(list.length * 3);
    const c = new Color();
    list.forEach(({ day, pattern }, i) => {
      c.set(days[day - 1].color).toArray(color, i * 3);
      design.set([pattern, model.markable ? 1 : 0, model.top], i * 3);
    });
    g.setAttribute('aColor', new InstancedBufferAttribute(color, 3));
    g.setAttribute('aDesign', new InstancedBufferAttribute(design, 3));
    g.setAttribute('aInfo', new InstancedBufferAttribute(new Float32Array(list.length * 4), 4));
    g.setAttribute('aFav', new InstancedBufferAttribute(new Float32Array(list.length), 1));
    return g;
  }, [shape, list]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  useEffect(() => {
    const info = geometry.getAttribute('aInfo') as InstancedBufferAttribute;
    list.forEach(({ day }, i) => {
      const isOpened = opened.includes(day);
      info.setXYZW(i, day, angleAt(helix, tOf(day)), isOpened ? 1 : 0, day === unlocked && !isOpened ? 1 : 0);
    });
    info.needsUpdate = true;
  }, [geometry, list, helix, opened, unlocked]);

  useEffect(() => {
    const fav = geometry.getAttribute('aFav') as InstancedBufferAttribute;
    list.forEach(({ day }, i) => fav.setX(i, favs.includes(day) ? 1 : 0));
    fav.needsUpdate = true;
  }, [geometry, list, favs]);

  return (
    <instancedMesh
      ref={onMesh}
      args={[geometry, material, list.length]}
      renderOrder={1}
      frustumCulled={false}
      dispose={null}
    />
  );
}
