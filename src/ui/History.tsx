import gsap from 'gsap';
import { useLayoutEffect, useRef, useState } from 'react';
import { prefs } from '../prefs';
import { useStore } from '../store';

/** Earlier lines. His last one shrinks into place; the rest wait in the drawer. */
export function History() {
  const history = useStore((s) => s.history);
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  const seen = useRef(0);

  useLayoutEffect(() => {
    const el = list.current;
    if (!history.length) {
      seen.current = 0;
      setOpen(false);
      return;
    }
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    const fresh = history.slice(seen.current);
    seen.current = history.length;
    if (prefs.reduced) return;
    // Once he is asleep there is no subtitle to shrink from, so just fade in.
    const slot = document.querySelector('.subtitle');
    const from = slot?.getBoundingClientRect();
    for (const entry of fresh) {
      const item = el.querySelector<HTMLElement>(`[data-id="${entry.id}"]`);
      if (!item) continue;
      const shrink = slot && from && entry.who === 'hollis';
      const to = item.getBoundingClientRect();
      gsap.from(item, {
        x: shrink ? from.left - to.left : 0,
        y: shrink ? from.top - to.top : 18,
        scale: shrink ? parseFloat(getComputedStyle(slot).fontSize) / parseFloat(getComputedStyle(item).fontSize) : 1,
        transformOrigin: '0 0', opacity: shrink ? 0.95 : 0,
        duration: 0.85, ease: 'expo.out', clearProps: 'all',
      });
    }
  }, [history]);

  if (!history.length) return <div className="history" />;
  const shown = open ? history : history.slice(-2);
  return (
    <div className="history">
      {history.length > 2 && (
        <button type="button" className="quiet" aria-expanded={open} aria-controls="earlier" onClick={() => setOpen(!open)}>
          {open ? 'Hide earlier lines' : 'Earlier lines'}
        </button>
      )}
      <ol id="earlier" ref={list} className={open ? 'open' : undefined} tabIndex={open ? 0 : undefined} aria-label="Conversation so far">
        {shown.map((e) => (
          <li key={e.id} data-id={e.id} className={e.who}>
            <span className="sr">{e.who === 'you' ? 'You: ' : 'Hollis: '}</span>{e.text}
          </li>
        ))}
      </ol>
    </div>
  );
}
