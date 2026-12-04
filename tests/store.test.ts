import { beforeEach, describe, expect, it } from 'vitest';

// The store reads the address for the preview day at load; give it a plain one.
(globalThis as unknown as { location: { search: string; hash: string } }).location ??= { search: '', hash: '' };
(globalThis as unknown as { window: unknown }).window ??= globalThis;
const kept = new Map<string, string>();
(globalThis as unknown as { localStorage: unknown }).localStorage ??= {
  getItem: (k: string) => kept.get(k) ?? null,
  setItem: (k: string, v: string) => kept.set(k, v),
  removeItem: (k: string) => kept.delete(k),
};
const { useStore } = await import('../src/store');

const reset = (view: 'follow' | 'lock' | 'drift', target: number) =>
  useStore.setState({ view, loop: view !== 'follow', target, phase: 'browsing', unlocked: 25, shortTurn: false, pendingOpen: null });

describe('view switch', () => {
  beforeEach(() => reset('lock', 1));

  it('a tapped day in lock takes the short turn; a drag does not', () => {
    useStore.getState().tapDay(25);
    expect(useStore.getState().shortTurn).toBe(true);
    expect(useStore.getState().target).toBe(0); // day 25, one step back round the loop
    useStore.getState().move(1);
    expect(useStore.getState().shortTurn).toBe(false);
  });

  it('follow mode keeps winding day by day', () => {
    reset('follow', 1);
    useStore.getState().tapDay(25);
    expect(useStore.getState().shortTurn).toBe(false);
    expect(useStore.getState().target).toBe(25);
  });

  it('leaving drift stops on the next day coming round, the way it was turning', () => {
    reset('drift', 13.4);
    useStore.getState().setView('lock');
    expect(useStore.getState().target).toBe(13);
    reset('drift', 0.6); // between day 1 and, round the loop, day 25
    useStore.getState().setView('lock');
    expect(useStore.getState().target).toBe(0);
  });
});
