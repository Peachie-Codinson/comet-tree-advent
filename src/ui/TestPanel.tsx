import { lazy, Suspense, useId, useState } from 'react';
import { DAYS } from '../config';
import { nearest } from '../geometry/carousel';
import { isCardUp, useStore } from '../store';
import { useTuning } from '../tuning';

const Editor = lazy(() => import('./Editor'));

/** Writes ?day=N into the address (dropping ?preview, which would override it), so reloads and the date check keep it. */
function setDays(n: number) {
  const url = new URL(location.href);
  url.searchParams.delete('preview');
  url.searchParams.set('day', String(n));
  // Keep a bare ?test rather than the ?test= URLSearchParams would write.
  history.replaceState(history.state, '', url.href.replace(/([?&]test)=(?=&|#|$)/, '$1'));
  const store = useStore.getState();
  store.refreshDate();
  store.move(nearest(store.target, Math.max(1, n), store.loop));
}

/** `?test`: pick how many days are unlocked, in any build. */
export default function TestPanel() {
  const unlocked = useStore((s) => s.unlocked);
  const opened = useStore((s) => s.opened.length);
  const hidden = useStore((s) => isCardUp(s.phase));
  const id = useId();
  const [editing, setEditing] = useState(false);
  const swinging = useTuning((t) => t.ornament.wobble > 0);
  return (
    <>
      <aside
        className="test-panel"
        data-hidden={hidden || undefined}
        data-dev={import.meta.env.DEV || undefined}
        aria-label="Test view"
      >
        <label htmlFor={id}>
          Days unlocked <output>{unlocked}</output>
        </label>
        <input
          id={id}
          type="range"
          min={0}
          max={DAYS}
          step={1}
          value={unlocked}
          onChange={(e) => setDays(Number(e.currentTarget.value))}
        />
        <div className="test-panel-row">
          <button type="button" onClick={() => setDays(Math.max(0, unlocked - 1))} aria-label="One day fewer">
            −
          </button>
          <button type="button" onClick={() => setDays(Math.min(DAYS, unlocked + 1))} aria-label="One day more">
            +
          </button>
          <button type="button" disabled={!opened} onClick={() => useStore.setState({ opened: [] })}>
            Clear opened ({opened})
          </button>
        </div>
        <label className="test-panel-check">
          <input
            type="checkbox"
            checked={swinging}
            onChange={(e) => {
              const on = e.currentTarget.checked;
              useTuning.setState((t) => ({ ornament: { ...t.ornament, wobble: on ? 1 : 0 } }));
            }}
          />
          Ornaments swing
        </label>
        <button type="button" className="test-panel-wide" onClick={() => setEditing(true)}>
          Message editor
        </button>
      </aside>
      {editing && (
        <Suspense fallback={null}>
          <Editor onClose={() => setEditing(false)} />
        </Suspense>
      )}
    </>
  );
}
