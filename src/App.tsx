import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { isCardUp, useStore } from './store';
import { Announcer, Credits, DayList, OpenBar } from './ui/Controls';
import { Fallback, hasWebGL } from './ui/Fallback';
import { HeartBar } from './ui/HeartBar';
import { startHistory } from './ui/history';
import { useCarouselInput } from './ui/useCarouselInput';
import { ViewSwitch } from './ui/ViewSwitch';

const Scene = lazy(() => import('./scene/Scene'));
const CardHost = lazy(() => import('./ui/CardHost'));
const DevPanel = import.meta.env.DEV ? lazy(() => import('./ui/DevPanel')) : null;
const TestPanel = new URLSearchParams(location.search).has('test') ? lazy(() => import('./ui/TestPanel')) : null;

export default function App() {
  const bind = useCarouselInput();
  const [webgl] = useState(() => !new URLSearchParams(location.search).has('flat') && hasWebGL());
  // The card's code and art wait until the tree is lit.
  const arrived = useStore((s) => s.phase !== 'intro');
  const dimmed = useStore((s) => isCardUp(s.phase) && s.phase !== 'closing');

  useEffect(() => {
    const stop = startHistory();
    // A page left open overnight unlocks the next day by itself.
    const refresh = () => useStore.getState().refreshDate();
    const timer = setInterval(refresh, 30_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      stop();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  return (
    <>
      <h1 className="sr-only">Comet Tree Advent Calendar</h1>
      <main className="stage" data-dimmed={dimmed || undefined} {...bind()}>
        {webgl ? (
          <SceneBoundary>
            <Suspense fallback={null}>
              <Scene />
            </Suspense>
          </SceneBoundary>
        ) : (
          <Fallback />
        )}
      </main>
      <OpenBar />
      {webgl && <ViewSwitch />}
      {webgl && <HeartBar />}
      <DayList />
      <Announcer />
      <Credits />
      {arrived && (
        <Suspense fallback={null}>
          <CardHost />
        </Suspense>
      )}
      {TestPanel && (
        <Suspense fallback={null}>
          <TestPanel />
        </Suspense>
      )}
      {DevPanel && (
        <Suspense fallback={null}>
          <DevPanel />
        </Suspense>
      )}
    </>
  );
}

/** If the 3D scene cannot start (lost context, failed download), show the flat tree instead. */
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <Fallback /> : this.props.children;
  }
}
