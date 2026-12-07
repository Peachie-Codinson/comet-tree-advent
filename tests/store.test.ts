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

  it('at midnight, carries whoever waits on the latest day on to the new one', () => {
    reset('follow', 4);
    useStore.setState({ unlocked: 4 });
    location.search = '?day=5';
    useStore.getState().refreshDate();
    expect(useStore.getState().unlocked).toBe(5);
    expect(useStore.getState().target).toBe(5);
    // Somewhere else on the tree: left where they are.
    reset('follow', 2);
    useStore.setState({ unlocked: 5 });
    location.search = '?day=6';
    useStore.getState().refreshDate();
    expect(useStore.getState().target).toBe(2);
    location.search = '';
  });

  it('stars and unstars favourites, kept in order', () => {
    useStore.setState({ favs: [] });
    useStore.getState().toggleFav(9);
    useStore.getState().toggleFav(3);
    expect(useStore.getState().favs).toEqual([3, 9]);
    useStore.getState().toggleFav(9);
    expect(useStore.getState().favs).toEqual([3]);
  });

  it('a tap on the zoomed-out tree comes back in to that day, without opening it', () => {
    reset('follow', 1);
    useStore.setState({ zoomed: true });
    useStore.getState().tapDay(1);
    expect(useStore.getState()).toMatchObject({ zoomed: false, target: 1, pendingOpen: null });
  });

  it('a dot tapped on the strip takes the short turn in any view; the slider sweeps', () => {
    reset('follow', 4);
    useStore.getState().goTo(25, true);
    expect(useStore.getState()).toMatchObject({ target: 25, shortTurn: true });
    useStore.getState().slideTo(12.4);
    expect(useStore.getState()).toMatchObject({ target: 12.4, shortTurn: false });
  });

  it('the slider stays on the lap the locked tree is on', () => {
    reset('lock', 53); // day 3, two laps on
    useStore.getState().slideTo(20.5);
    expect(useStore.getState().target).toBe(70.5);
    useStore.getState().slideTo(40);
    expect(useStore.getState().target).toBe(75); // the strip ends at the star
  });
});

describe('heart on the real day', () => {
  const rect = { x: 0, y: 0, size: 20 };
  beforeEach(() => {
    reset('follow', 25);
    useStore.setState({ canHeart: true, heart: false, phase: 'browsing', openDay: null });
  });

  it('with only the phone set forward, the star opens its card', () => {
    useStore.setState({ heartTime: false });
    useStore.getState().beginOpen(25, rect);
    expect(useStore.getState().heart).toBe(false);
    expect(useStore.getState().phase).toBe('opening');
    expect(useStore.getState().openDay).toBe(25);
    useStore.setState({ phase: 'browsing', openDay: null });
    useStore.getState().enterHeart();
    expect(useStore.getState().heart).toBe(false);
  });

  it('on the real day, the star opens the heart', () => {
    useStore.setState({ heartTime: true });
    useStore.getState().beginOpen(25, rect);
    expect(useStore.getState().heart).toBe(true);
  });
});
