import { useEffect, useMemo, useState } from 'react';
import { bridge } from '../bridge';
import { prefs } from '../prefs';
import { sound } from '../sound';
import { useStore } from '../store';

/** His current line, appearing word by word. Screen readers get it whole. */
export function Subtitles() {
  const line = useStore((s) => s.line);
  return (
    <div className="subtitle">
      <p className="sr" aria-live="polite">{line?.text ?? ''}</p>
      {line && <Words key={line.id} id={line.id} text={line.text} full={line.full} />}
    </div>
  );
}

function Words({ id, text, full }: { id: number; text: string; full: boolean }) {
  const words = useMemo(() => text.split(' '), [text]);
  const [count, setCount] = useState(prefs.reduced ? words.length : 0);

  useEffect(() => {
    if (full) setCount(words.length);
  }, [full, words]);

  useEffect(() => {
    if (count >= words.length) {
      const t = setTimeout(() => useStore.getState().lineDone(id), 250);
      return () => clearTimeout(t);
    }
    // Speak in phrases: short words run together, punctuation takes a breath.
    const previous = words[count - 1] ?? '';
    const pause = !count ? 180 : /[.?!]$/.test(previous) ? 480 : /[,:;]$/.test(previous) ? 270 : 95 + previous.length * 13;
    const t = setTimeout(() => {
      setCount((c) => c + 1);
      bridge.pulse(0.45 + Math.min(words[count].length, 9) * 0.07);
      sound.word();
    }, pause);
    return () => clearTimeout(t);
  }, [count, words, id]);

  return (
    <p className="words" aria-hidden="true">
      {words.map((w, i) => (
        <span key={i} className={i < count ? 'on' : undefined}>{w}{' '}</span>
      ))}
    </p>
  );
}
