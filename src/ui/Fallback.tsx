import { useEffect, useRef } from 'react';
import { DAYS, palette, tunable } from '../config';
import { days } from '../content';
import { litHeight, pointAt, sampleCurve, tOf } from '../geometry/helix';
import { centeredDay, describeDay, useStore } from '../store';

const { helix } = tunable;
/** A gentle downward look at the same curve: x across, height up, depth nudged into y. */
const flat = ([x, y, z]: readonly [number, number, number]) => [x * 1.05, -(y - z * 0.16)] as const;
const path = (points: (readonly [number, number, number])[]) =>
  points.map((p, i) => `${i ? 'L' : 'M'}${flat(p).map((n) => n.toFixed(2)).join(' ')}`).join('');

/** Framed on the tree, whatever its size. */
const half = helix.R * 1.2 + 0.6;
const viewBox = [-half, -helix.H - 1.2, half * 2, helix.H + helix.R * 0.2 + 2].join(' ');

/** Without WebGL: a flat SVG spiral with the same 25 days and the same card. */
export function Fallback() {
  const unlocked = useStore((s) => s.unlocked);
  const opened = useStore((s) => s.opened);
  const center = useStore((s) => centeredDay(s.target, s.loop));
  const pending = useStore((s) => s.pendingOpen);
  const phase = useStore((s) => s.phase);
  const svg = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (useStore.getState().phase === 'intro') useStore.setState({ phase: 'browsing', settled: true });
  }, []);

  useEffect(() => {
    if (pending == null || phase !== 'browsing') return;
    const box = svg.current!.querySelector(`[data-day="${pending}"]`)!.getBoundingClientRect();
    useStore.getState().beginOpen(pending, {
      x: box.x + box.width / 2,
      y: box.y + box.height / 2,
      size: box.width,
    });
  }, [pending, phase]);

  const points = sampleCurve(helix, 700);
  const lit = litHeight(helix, unlocked);
  return (
    <svg ref={svg} className="fallback" viewBox={viewBox} aria-hidden="true">
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={path(points)} stroke={palette.garlandMuted} strokeWidth=".05" opacity=".75" />
        <path d={path(points.filter((p) => p[1] <= lit))} stroke={palette.garlandLit} strokeWidth=".07" />
      </g>
      {days.map(({ day, color }) => {
        const [x, y] = flat(pointAt(helix, tOf(day)));
        const on = day <= unlocked;
        const r = day === DAYS ? 0.26 : 0.17;
        return (
          <g
            key={day}
            className="fallback-day"
            transform={`translate(${x} ${y})`}
            onClick={() => useStore.getState().tapDay(day)}
          >
            <title>{describeDay(day, unlocked, opened)}</title>
            <circle r=".42" fill="transparent" stroke={day === center ? palette.halo : 'none'} strokeWidth=".035" />
            <circle
              data-day={day}
              r={r}
              fill={on ? color : palette.skyBottom}
              stroke={on ? palette.spark : '#5b6590'}
              strokeWidth=".045"
            />
            {on && opened.includes(day) && <circle r=".055" fill={palette.spark} />}
          </g>
        );
      })}
    </svg>
  );
}

export function hasWebGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}
