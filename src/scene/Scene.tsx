import { PerformanceMonitor } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import type { BloomEffect } from 'postprocessing';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Group, HalfFloatType } from 'three';
import { isCardUp, useStore } from '../store';
import { useTuning } from '../tuning';
import { CameraRig } from './CameraRig';
import { CometHead } from './CometHead';
import { Garland } from './Garland';
import { Ornaments } from './Ornaments';
import { Dust, Haze } from './Parallax';
import { rt } from './runtime';
import { Sky } from './Sky';

const DPR_STEPS = [2, 1.5, 1];
const IDLE_FRAME_MS = 100;

export default function Scene() {
  const phase = useStore((s) => s.phase);
  const [quality, setQuality] = useState(0);
  const [hidden, setHidden] = useState(document.hidden);

  useEffect(() => {
    const update = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  // With a card resting on top, a few frames a second are enough.
  const resting = phase === 'front' || phase === 'flipping' || phase === 'reading';
  const browsing = phase === 'browsing' || phase === 'dragging';

  return (
    <Canvas
      flat
      dpr={Math.min(window.devicePixelRatio, DPR_STEPS[quality])}
      // Paused while the card turns over, so the turn has the whole frame to itself.
      frameloop={hidden || phase === 'flipping' ? 'never' : resting ? 'demand' : 'always'}
      camera={{ near: 0.1, far: 260, position: [0, 6, 30] }}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      // The canvas is scenery: the Open button and the hidden list carry every action.
      aria-hidden="true"
      onCreated={(state) => {
        if (import.meta.env.DEV) (window as unknown as { r3f: unknown }).r3f = state;
      }}
      style={{ pointerEvents: 'none' }}
    >
      <color attach="background" args={['#070B1F']} />
      <CameraRig />
      {/* The tree lights up without waiting for the star map. */}
      <Suspense fallback={null}>
        <Sky />
      </Suspense>
      <Haze />
      <Tree />
      <CometHead />
      <Dust />
      <Effects half={quality > 0} />
      {resting && !hidden && <SlowFrames />}
      {browsing && !hidden && (
        <PerformanceMonitor onDecline={() => setQuality((q) => Math.min(DPR_STEPS.length - 1, q + 1))} />
      )}
    </Canvas>
  );
}

function Tree() {
  const group = useRef<Group>(null);
  useFrame(() => {
    group.current!.rotation.y = rt.phi;
  });
  return (
    <group ref={group}>
      <Ornaments />
      <Garland />
    </group>
  );
}

function SlowFrames() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const timer = setInterval(() => invalidate(), IDLE_FRAME_MS);
    return () => clearInterval(timer);
  }, [invalidate]);
  return null;
}

function Effects({ half }: { half: boolean }) {
  const bloom = useTuning((t) => t.bloom);
  const cardUp = useStore((s) => isCardUp(s.phase));
  const ref = useRef<BloomEffect>(null);

  // Mipmap blur ignores resolutionScale, so halve the size the effect is told about.
  useEffect(() => {
    const effect = ref.current;
    if (!effect) return;
    const { baseWidth, baseHeight } = effect.resolution;
    const original = Object.getPrototypeOf(effect).setSize as BloomEffect['setSize'];
    if (half) {
      effect.setSize = (w, h) => original.call(effect, Math.round(w / 2), Math.round(h / 2));
      effect.setSize(baseWidth, baseHeight);
    }
    return () => {
      effect.setSize = original;
    };
  }, [half]);

  useFrame((_, dt) => {
    if (!ref.current) return;
    const goal = cardUp ? bloom.intensity * 0.35 : bloom.intensity;
    ref.current.intensity += (goal - ref.current.intensity) * (1 - Math.exp(-Math.min(dt, 0.1) * 8));
  });

  return (
    <EffectComposer multisampling={0} frameBufferType={HalfFloatType} enableNormalPass={false}>
      <Bloom
        ref={ref as never}
        mipmapBlur
        luminanceThreshold={bloom.threshold}
        luminanceSmoothing={bloom.smoothing}
        radius={bloom.radius}
        levels={bloom.levels}
      />
      <Vignette offset={0.28} darkness={0.55} />
    </EffectComposer>
  );
}
