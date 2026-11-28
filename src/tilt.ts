import { config } from './config';
import { prefersReducedMotion } from './reducedMotion';

/** Phone tilt relative to how the phone was first held, from -1 to 1. The layers read it each frame. */
export const tilt = { x: 0, y: 0 };

type PermissionApi = { requestPermission?: () => Promise<string> };
let asked = false;

/** Must be called from a tap: iOS only shows its prompt during a user gesture. */
export function enableTilt() {
  if (asked || !config.phoneTilt || !matchMedia('(pointer: coarse)').matches) return;
  if (prefersReducedMotion() || typeof DeviceOrientationEvent === 'undefined') return;
  asked = true;
  const api = DeviceOrientationEvent as unknown as PermissionApi;
  if (!api.requestPermission) listen();
  else
    api.requestPermission().then(
      (r) => r === 'granted' && listen(),
      () => {},
    );
}

function listen() {
  let rest: { b: number; g: number } | undefined;
  const unit = (v: number) => Math.min(1, Math.max(-1, v / 20));
  addEventListener('deviceorientation', (e) => {
    if (e.beta == null || e.gamma == null) return;
    rest ??= { b: e.beta, g: e.gamma };
    tilt.x = unit(e.gamma - rest.g);
    tilt.y = unit(e.beta - rest.b);
  });
}
