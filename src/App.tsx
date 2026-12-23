import { lazy, Suspense, useEffect, useState } from 'react';
import { bridge } from './bridge';
import { prefs } from './prefs';
import { sound } from './sound';
import { useStore } from './store';
import { Conversation } from './ui/Conversation';
import { Header } from './ui/Header';
import { StaticHollis } from './ui/StaticHollis';

const Scene = lazy(() => import('./scene/Scene'));

export function App() {
  const [webgl, setWebgl] = useState(prefs.webgl);
  const [ready, setReady] = useState(!prefs.webgl);

  useEffect(() => {
    const { activity } = useStore.getState();
    const onPointer = (e: PointerEvent) => {
      activity();
      bridge.point(e.clientX, e.clientY, e.pointerType !== 'mouse');
    };
    const onTouch = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) bridge.point(t.clientX, t.clientY, true);
    };
    // A tap anywhere that is not a control wakes him, or hurries him along.
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element).closest('button, a, input, label, dialog, .history')) return;
      const { phase, wake, skip } = useStore.getState();
      if (phase === 'asleep') wake();
      else skip();
    };
    const onKey = (e: KeyboardEvent) => {
      activity();
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) useStore.getState().skip();
    };
    const onVisibility = () => sound.suspend(document.hidden);
    addEventListener('pointermove', onPointer);
    addEventListener('pointerdown', onPointer);
    addEventListener('touchmove', onTouch, { passive: true });
    addEventListener('click', onClick);
    addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      removeEventListener('pointermove', onPointer);
      removeEventListener('pointerdown', onPointer);
      removeEventListener('touchmove', onTouch);
      removeEventListener('click', onClick);
      removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <div className="app" data-ready={ready}>
      {webgl ? (
        <Suspense fallback={null}>
          <Scene onReady={() => setReady(true)} onLost={() => { setWebgl(false); setReady(true); }} />
        </Suspense>
      ) : <StaticHollis />}
      <div className="grain" aria-hidden="true" />
      <Header />
      <main>
        <p className="sr">
          Hollis is a person in a rust-coloured roll-neck jumper whose head is an old cream enamel television set, with a round
          screen, two dials, a leather handle, a bent aerial and a coiled red cord. His face is two amber lights on the screen.
        </p>
        <Conversation />
      </main>
    </div>
  );
}
