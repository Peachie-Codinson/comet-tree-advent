import { button, Leva, useControls } from 'leva';
import { useEffect } from 'react';
import { tunable, type Tunable } from '../config';
import { isCardUp, useStore } from '../store';
import { useTuning } from '../tuning';

/** Dev builds only: live sliders over the values in config.ts. */
export default function DevPanel() {
  const cardUp = useStore((s) => isCardUp(s.phase));
  const helix = useControls('helix', {
    H: { value: tunable.helix.H, min: 6, max: 20, step: 0.1 },
    R: { value: tunable.helix.R, min: 1.5, max: 8, step: 0.1 },
    N: { value: tunable.helix.N, min: 1, max: 8, step: 0.25 },
    overshoot: { value: tunable.helix.overshoot, min: 0, max: 0.15, step: 0.005 },
  });
  const ornament = useControls('ornament', {
    base: { value: tunable.ornament.base, min: 0.2, max: 1, step: 0.01 },
    top: { value: tunable.ornament.top, min: 0.2, max: 1, step: 0.01 },
    focusScale: { value: tunable.ornament.focusScale, min: 1, max: 3, step: 0.05 },
    phoneRest: { value: tunable.ornament.phoneRest, min: 1, max: 2.5, step: 0.05 },
    phoneFocus: { value: tunable.ornament.phoneFocus, min: 1, max: 2.5, step: 0.05 },
    wobble: { value: tunable.ornament.wobble, min: 0, max: 3, step: 0.05 },
  });
  const garland = useControls('garland', {
    tailWidth: { value: tunable.garland.tailWidth, min: 0.005, max: 0.2, step: 0.005 },
    headWidth: { value: tunable.garland.headWidth, min: 0.02, max: 0.4, step: 0.005 },
    swell: { value: tunable.garland.swell, min: 0.5, max: 4, step: 0.05 },
    sparkles: { value: tunable.garland.sparkles, min: 0, max: 4000, step: 100 },
    sparkleSpread: { value: tunable.garland.sparkleSpread, min: 0, max: 0.8, step: 0.01 },
  });
  const camera = useControls('camera', {
    distance: { value: tunable.camera.distance, min: 3, max: 25, step: 0.1 },
    distanceTop: { value: tunable.camera.distanceTop, min: 2, max: 25, step: 0.1 },
    wideTan: { value: tunable.camera.wideTan, min: 0.2, max: 0.8, step: 0.01 },
    maxTan: { value: tunable.camera.maxTan, min: 0.4, max: 1.2, step: 0.01 },
    loopTilt: { value: tunable.camera.loopTilt, min: -0.4, max: 0.6, step: 0.01 },
    loopZoom: { value: tunable.camera.loopZoom, min: 1, max: 2, step: 0.05 },
    driftTurnSeconds: { value: tunable.camera.driftTurnSeconds, min: 10, max: 180, step: 5 },
    driftFill: { value: tunable.camera.driftFill, min: 0.5, max: 1.1, step: 0.01 },
  });
  const layer = (l: { turn: number; rise: number }) => ({
    turn: { value: l.turn, min: 0, max: 2.5, step: 0.01 },
    rise: { value: l.rise, min: 0, max: 2.5, step: 0.01 },
  });
  const dust = useControls('parallax.dust', layer(tunable.parallax.dust), { collapsed: true });
  const haze = useControls('parallax.haze', layer(tunable.parallax.haze), { collapsed: true });
  const far = useControls('parallax.sky', layer(tunable.parallax.sky), { collapsed: true });
  const sky = useControls(
    'sky',
    {
      ra: { value: tunable.sky.ra, min: 0, max: 360, step: 1 },
      dec: { value: tunable.sky.dec, min: -90, max: 90, step: 1 },
      lift: { value: tunable.sky.lift, min: -40, max: 40, step: 1 },
      anchorDay: { value: tunable.sky.anchorDay, min: 0, max: 25, step: 1 },
    },
    { collapsed: true },
  );
  const balance = useControls('balance', {
    stars: { value: tunable.balance.stars, min: 0, max: 1.5, step: 0.01 },
    virgoLines: { value: tunable.balance.virgoLines, min: 0, max: 1, step: 0.01 },
    milkyWay: { value: tunable.balance.milkyWay, min: 0, max: 1, step: 0.01 },
    haze: { value: tunable.balance.haze, min: 0, max: 0.4, step: 0.01 },
    dust: { value: tunable.balance.dust, min: 0, max: 0.6, step: 0.01 },
    treeShade: { value: tunable.balance.treeShade, min: 0, max: 1, step: 0.01 },
    mutedGarland: { value: tunable.balance.mutedGarland, min: 0, max: 1, step: 0.01 },
    mutedRing: { value: tunable.balance.mutedRing, min: 0.5, max: 5, step: 0.1 },
  });
  const bloom = useControls(
    'bloom',
    {
      intensity: { value: tunable.bloom.intensity, min: 0, max: 4, step: 0.05 },
      threshold: { value: tunable.bloom.threshold, min: 0, max: 2, step: 0.01 },
      smoothing: { value: tunable.bloom.smoothing, min: 0, max: 1, step: 0.01 },
      radius: { value: tunable.bloom.radius, min: 0, max: 1, step: 0.01 },
      levels: { value: tunable.bloom.levels, min: 2, max: 8, step: 1 },
    },
    { collapsed: true },
  );
  const carousel = useControls('carousel', {
    smoothTime: { value: tunable.carousel.smoothTime, min: 0.03, max: 0.5, step: 0.01 },
  });
  useControls({
    'copy values': button(() => void navigator.clipboard.writeText(JSON.stringify(useTuning.getState(), null, 2))),
  });

  // Leva hands back fresh objects on every change, so compare by content to avoid rebuilds.
  const next: Tunable = { helix, ornament, garland, camera, parallax: { dust, haze, sky: far }, sky, balance, bloom, carousel };
  const key = JSON.stringify(next);
  useEffect(() => {
    const now = useTuning.getState();
    const patch: Record<string, unknown> = {};
    for (const [k, value] of Object.entries(JSON.parse(key) as Tunable)) {
      if (JSON.stringify(now[k as keyof Tunable]) !== JSON.stringify(value)) patch[k] = value;
    }
    if (Object.keys(patch).length) useTuning.setState(patch);
  }, [key]);

  // Moved down out of the way of the Loop switch in the corner.
  return <Leva hidden={cardUp} collapsed titleBar={{ title: 'Tuning (dev only)', position: { x: 0, y: 52 } }} />;
}
