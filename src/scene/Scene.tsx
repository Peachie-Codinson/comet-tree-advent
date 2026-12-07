import { PerformanceMonitor } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import type { BloomEffect } from 'postprocessing';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Group, HalfFloatType } from 'three';
import { DAYS } from '../config';
import { isCardUp, isKeepsake, useStore } from '../store';
import { useTuning } from '../tuning';
import { CameraRig } from './CameraRig';
import { CometHead } from './CometHead';
import { heartView, hs, leanOf, SWAP } from './heart/state';
import { Garland } from './Garland';
import { Ornaments } from './Ornaments';
import { Dust, Haze } from './Parallax';
import { rt } from './runtime';
import { fadeAll, treeFade } from './treeFade';
import { Sky } from './Sky';

const Heart = lazy(() => import('./heart/Heart'));

const DPR_STEPS = [2, 1.5, 1];
const IDLE_FRAME_MS = 100;
/** How long after the arrival the heart starts getting ready, out of sight. */
const HEART_WARM_MS = 1500;

/** Whether this page load opened in keepsake, decided once: the scene may mount more than once. */
let keepsakeStart: boolean | null = null;

export default function Scene() {
  const phase = useStore((s) => s.phase);
  const [quality, setQuality] = useState(0);
  const [hidden, setHidden] = useState(document.hidden);
  // The heart is built once it can be reached (December 25), out of sight, so the first way in doesn't stop
  // to fetch, build and compile it. Getting it ready holds the page up for a moment, so it waits for the
  // arrival to finish and the tree to be still. Built at once if wanted sooner.
  const wantHeart = useStore((s) => s.heart);
  const reachable = useStore((s) => s.unlocked >= DAYS && s.phase !== 'intro');
  const [heart, setHeart] = useState(wantHeart);
  if (wantHeart && !heart) setHeart(true);
  useEffect(() => {
    if (!reachable || heart) return;
    let idle = 0;
    const timer = setTimeout(() => {
      if ('requestIdleCallback' in window) idle = requestIdleCallback(() => setHeart(true), { timeout: 2000 });
      else setHeart(true);
    }, HEART_WARM_MS);
    return () => {
      clearTimeout(timer);
      if (idle) cancelIdleCallback(idle);
    };
  }, [reachable, heart]);
  useEffect(() => {
    useStore.setState({ canHeart: true });
    // Keepsake: straight into the heart, already there, with no arrival and no way in to watch. A link to a
    // day still goes to that day. A moment later, so only the scene that stays mounted does it.
    const s = useStore.getState();
    // Only once the real day is confirmed (heartTime.ts): until then the arrival plays as usual.
    keepsakeStart ??= isKeepsake(s) && !location.hash && s.phase === 'intro';
    const go = () => {
      keepsakeStart = false;
      hs.h = 1;
      useStore.setState({ heart: true, phase: 'browsing', lastArrival: useStore.getState().unlocked, target: DAYS, pendingOpen: null, heartOpen: false, heartFocus: null });
    };
    let timer = 0;
    let unsub = () => {};
    if (keepsakeStart && s.heartTime) timer = window.setTimeout(go);
    else if (keepsakeStart)
      unsub = useStore.subscribe((now) => {
        if (!now.heartTime) return;
        unsub();
        if (now.phase === 'intro') go();
      });
    return () => {
      clearTimeout(timer);
      unsub();
      useStore.setState({ canHeart: false, heart: false });
    };
  }, []);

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
      {heart && (
        <Suspense fallback={null}>
          <Heart />
        </Suspense>
      )}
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
    const g = group.current!;
    g.rotation.y = rt.phi;
    // Leaning in toward the camera, about the base, on the way to the heart.
    g.rotation.x = leanOf(heartView());
    // Going in to the heart, the tree fades as the star flares, and is gone (not drawn at all) past the swap.
    const e = heartView();
    // Done once, at the start (skipped once done), so nothing recompiles on the way in.
    fadeAll(g);
    const x = Math.min(1, Math.max(0, (e - 0.08) / (SWAP - 0.08)));
    treeFade.value = 1 - x * x * (3 - 2 * x);
    g.visible = treeFade.value > 0.001;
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
    // At the heart the glow keeps to the brightest light, so the glass keeps its color.
    const e = heartView();
    const full = bloom.intensity * (1 - 0.7 * e);
    const goal = cardUp ? full * 0.35 : full;
    ref.current.intensity += (goal - ref.current.intensity) * (1 - Math.exp(-Math.min(dt, 0.1) * 8));
    ref.current.luminanceMaterial.threshold = bloom.threshold + (0.85 - bloom.threshold) * e;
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
