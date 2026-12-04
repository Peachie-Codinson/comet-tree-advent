import { Sparkles } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { easing } from 'maath';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { AdditiveBlending, Color, Group, InstancedBufferAttribute, PlaneGeometry, Points, ShaderMaterial } from 'three';
import type { Tunable } from '../config';
import { heightAt, rotationFor, tOf } from '../geometry/helix';
import { prefersReducedMotion, useReduced } from '../reducedMotion';
import { tilt } from '../tilt';
import { tuning, useTuning } from '../tuning';
import { rt } from './runtime';

const smoothTilt = { x: 0, y: 0, frame: -1 };

/**
 * A layer that follows the carousel at its own fraction of the tree's turn and rise.
 * Under reduced motion it stays where it was when the visit began.
 * The sky is measured from its anchor day instead, so Virgo always sits behind that day's ornament.
 */
/** How long a layer takes to ease over a jump of the day in front (a tap, a short turn), in s. */
const EASE_SECONDS = 0.45;
const wrap = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

export function Layer({ layer, children }: { layer: keyof Tunable['parallax']; children: ReactNode }) {
  const group = useRef<Group>(null);
  // The part of a jump this layer has still to ease over, and how much of rt.skyJumps it has taken.
  const lag = useRef({ off: 0, taken: rt.skyJumps });
  useFrame((state, dt) => {
    const { helix, parallax, sky } = tuning();
    const { turn, rise } = parallax[layer];
    const still = prefersReducedMotion();
    const anchored = layer === 'sky';
    const ref = anchored && sky.anchorDay ? sky.anchorDay : rt.home;
    const homePhi = rotationFor(helix, ref);
    const homeY = heightAt(helix, tOf(ref));
    if (smoothTilt.frame !== state.gl.info.render.frame) {
      smoothTilt.frame = state.gl.info.render.frame;
      const k = 1 - Math.exp(-dt * 6);
      smoothTilt.x += (tilt.x - smoothTilt.x) * k;
      smoothTilt.y += (tilt.y - smoothTilt.y) * k;
    }
    const g = group.current!;
    // Measured from today, so a visit always opens on the same patch of sky; the sky from its anchor
    // day, so Virgo stands behind the star whenever the star is in front, however the tree got there.
    // A jump is caught up the short way round: the sky looks the same a whole turn on.
    // A jump is taken up as an offset that eases away the short way round (the sky looks the same a
    // whole turn on), starting and ending gently.
    const l = lag.current;
    if (l.taken !== rt.skyJumps) {
      l.off = wrap(l.off + turn * (rt.skyJumps - l.taken));
      l.taken = rt.skyJumps;
    }
    easing.damp(l, 'off', 0, EASE_SECONDS, dt);
    const goal = Number.isFinite(rt.skyPhi) ? turn * (rt.skyPhi - homePhi) : 0;
    g.rotation.y = still ? 0 : goal + l.off + smoothTilt.x * 0.03 * (0.4 + turn);
    // rise × the height on screen: the camera's own rise cancels the rest.
    const lift = still ? 0 : smoothTilt.y * 0.25;
    g.position.y = anchored
      ? rt.camY - rise * ((still ? homeY : rt.camY) - homeY + lift)
      : rt.camY - rise * ((still ? homeY : rt.camY) + lift);
  });
  return <group ref={group}>{children}</group>;
}

/** Near dust: soft points drifting between the camera and the tree. With dust parallax at 0 it holds still around the camera. */
export function Dust() {
  const ref = useRef<Points>(null);
  const follow = useRef<Group>(null);
  const reduced = useReduced();
  const level = useTuning((t) => t.balance.dust);
  // The camera dollies in and out as the tree narrows. Move with it, so browsing never sweeps the dust past the lens;
  // the ring sits where it would with the camera at the base of the tree.
  useFrame(({ camera }) => {
    const { helix, camera: cam } = tuning();
    follow.current!.position.z = camera.position.z - (helix.R + cam.distance);
  });
  useEffect(() => {
    // Sparkles fills a box. Push its points out into a ring so they never sit inside the tree.
    const pos = ref.current!.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const a = Math.atan2(pos.getX(i), pos.getZ(i));
      const r = 5.2 + 4.2 * Math.random();
      pos.setXYZ(i, r * Math.sin(a), pos.getY(i), r * Math.cos(a));
    }
    pos.needsUpdate = true;
  }, []);
  return (
    <Layer layer="dust">
      <group ref={follow}>
        <Sparkles
          ref={ref}
          count={150}
          scale={[14, 30, 14]}
          size={4}
          speed={reduced ? 0 : 0.25}
          opacity={level}
          noise={0.2}
          color="#9fb4e8"
          frustumCulled={false}
        />
      </group>
    </Layer>
  );
}

const HAZE = ['#5B3FA0', '#1F5E8C', '#7A3A6B'];

/** Three large, faint color clouds around the tree, drawn in one call. */
export function Haze() {
  const geometry = useMemo(() => {
    const g = new PlaneGeometry(2, 2);
    const color = new Float32Array(9);
    const place = new Float32Array(12); // x, y, z, size
    HAZE.forEach((hex, i) => {
      new Color(hex).toArray(color, i * 3);
      const a = Math.PI + (i - 0.35) * ((Math.PI * 2) / 3);
      place.set([30 * Math.sin(a), [6, -5, 4][i], 30 * Math.cos(a), [17, 14, 16][i]], i * 4);
    });
    g.setAttribute('aColor', new InstancedBufferAttribute(color, 3));
    g.setAttribute('aPlace', new InstancedBufferAttribute(place, 4));
    return g;
  }, []);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: AdditiveBlending,
        uniforms: { uLevel: { value: 0 } },
        vertexShader: /* glsl */ `
          attribute vec3 aColor;
          attribute vec4 aPlace;
          varying vec3 vColor;
          varying vec2 vP;
          void main() {
            vP = position.xy;
            vColor = aColor;
            vec4 mv = modelViewMatrix * vec4(aPlace.xyz, 1.0);
            mv.xy += position.xy * aPlace.w * vec2(1.25, 0.85);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uLevel;
          varying vec3 vColor;
          varying vec2 vP;
          void main() {
            float d = length(vP);
            float g = smoothstep(1.0, 0.0, d);
            gl_FragColor = vec4(vColor * g * g * uLevel, 1.0);
          }`,
      }),
    [],
  );
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  useFrame(() => {
    material.uniforms.uLevel.value = tuning().balance.haze;
  });
  return (
    <Layer layer="haze">
      <instancedMesh
        args={[geometry, material, 3]}
        renderOrder={-2}
        frustumCulled={false}
        dispose={null}
      />
    </Layer>
  );
}
