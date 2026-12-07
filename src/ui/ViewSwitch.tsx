import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { isCardUp, useStore, VIEWS, type View } from '../store';

const SLOT = 40; // px, one position of the knob
const DRAG_PX = 4;

const ABOUT: Record<View, { name: string; title: string }> = {
  drift: { name: 'Drift', title: 'Drift: the whole tree turns slowly by itself (nothing opens)' },
  lock: { name: 'Lock', title: 'Lock: a level view that loops round from the star to day 1' },
  follow: { name: 'Follow', title: 'Follow: the camera rides up and down the tree with the days' },
};

function Icon({ view }: { view: View }) {
  const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      {view === 'drift' && (
        // A circle with an arrow: round and round.
        <>
          <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" {...stroke} />
          <path d="M19.5 4v4.5H15" {...stroke} />
        </>
      )}
      {view === 'lock' && (
        <>
          <rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5" fill="currentColor" />
          <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" {...stroke} />
        </>
      )}
      {view === 'follow' && (
        // Up and down: the camera rides the tree.
        <path d="M12 3.5v17M7.5 8 12 3.5 16.5 8M7.5 16l4.5 4.5 4.5-4.5" {...stroke} />
      )}
    </svg>
  );
}

/**
 * The view switch in the corner: a pill whose knob sits left (drift), middle (lock) or right
 * (follow, the default). Tap a position or drag the knob; arrow keys move it too.
 */
export function ViewSwitch() {
  const view = useStore((s) => s.view);
  const hidden = useStore((s) => s.phase === 'intro' || isCardUp(s.phase) || s.heart);
  const at = VIEWS.indexOf(view);
  const track = useRef<HTMLDivElement>(null);
  const slots = useRef<(HTMLButtonElement | null)[]>([]);
  const drag = useRef<{ x0: number; moved: boolean; id: number } | null>(null);
  // The knob's offset while dragged, in px; null when it rests on its position.
  const [knobX, setKnobX] = useState<number | null>(null);

  const choose = (i: number) => useStore.getState().setView(VIEWS[Math.max(0, Math.min(VIEWS.length - 1, i))]);
  const xOf = (e: PointerEvent) => {
    const r = track.current!.getBoundingClientRect();
    return Math.max(0, Math.min(SLOT * (VIEWS.length - 1), e.clientX - r.left - 3 - SLOT / 2));
  };

  function down(e: PointerEvent) {
    if (e.button !== 0) return;
    drag.current = { x0: e.clientX, moved: false, id: e.pointerId };
  }
  function move(e: PointerEvent) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved && Math.abs(e.clientX - d.x0) < DRAG_PX) return;
    if (!d.moved) {
      d.moved = true;
      track.current!.setPointerCapture(e.pointerId);
    }
    setKnobX(xOf(e));
  }
  function up(e: PointerEvent) {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return; // a tap: the slot's own click chooses it
    choose(Math.round(xOf(e) / SLOT));
    setKnobX(null);
  }
  function cancel() {
    drag.current = null;
    setKnobX(null);
  }

  function key(e: KeyboardEvent) {
    const step = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = Math.max(0, Math.min(VIEWS.length - 1, at + step));
    choose(next);
    slots.current[next]?.focus();
  }

  return (
    <div
      ref={track}
      className="view-switch"
      role="radiogroup"
      aria-label="How to view the tree"
      data-hidden={hidden || undefined}
      data-dragging={knobX != null || undefined}
      // The carousel leaves its arrow keys to the switch while it has focus.
      data-own-input
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
      onKeyDown={key}
    >
      <span className="view-switch-knob" aria-hidden="true" style={{ transform: `translateX(${knobX ?? at * SLOT}px)` }}>
        <Icon view={knobX == null ? view : VIEWS[Math.round(knobX / SLOT)]} />
      </span>
      {VIEWS.map((v, i) => (
        <button
          key={v}
          ref={(el) => {
            slots.current[i] = el;
          }}
          type="button"
          role="radio"
          className="view-switch-slot"
          aria-checked={v === view}
          aria-label={ABOUT[v].name}
          title={ABOUT[v].title}
          tabIndex={v === view ? 0 : -1}
          onClick={() => choose(i)}
        >
          <Icon view={v} />
        </button>
      ))}
    </div>
  );
}
