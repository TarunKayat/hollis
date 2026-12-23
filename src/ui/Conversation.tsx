import { useEffect, useRef, useState, type FormEvent } from 'react';
import { bridge } from '../bridge';
import { dialogue } from '../dialogue';
import { site } from '../site.config';
import { briefText, useStore } from '../store';
import { History } from './History';
import { Subtitles } from './Subtitles';

let usingKeyboard = false;
addEventListener('keydown', (e) => (usingKeyboard = e.key === 'Tab' || usingKeyboard));
addEventListener('pointerdown', () => (usingKeyboard = false));

export function Conversation() {
  const phase = useStore((s) => s.phase);
  const root = useRef<HTMLElement>(null);
  const asleep = phase === 'asleep';

  // Buttons vanish once used; keep keyboard focus inside the conversation.
  useEffect(() => {
    if (!usingKeyboard) return;
    const lost = document.activeElement === document.body || document.activeElement === root.current;
    if (!lost) return;
    const first = phase === 'listening' || asleep ? root.current?.querySelector<HTMLElement>('[data-first]') : null;
    (first ?? root.current)?.focus();
  }, [phase, asleep]);

  return (
    <section className="talk" ref={root} tabIndex={-1} aria-label="Conversation with Hollis" data-phase={phase}>
      <History />
      {asleep ? <Hint /> : (
        <>
          <Subtitles />
          <Replies />
          <Ask />
        </>
      )}
    </section>
  );
}

function Hint() {
  const wake = useStore((s) => s.wake);
  return (
    <div className="hint">
      <button type="button" className="wake" onClick={wake} data-first>Tap to wake</button>
      <p>Hollis is a field set with excellent posture. He answers questions about {site.name}, once he’s warm.</p>
    </div>
  );
}

function Replies() {
  const { replies, step, phase, choose } = useStore();
  if (step === 'review' && phase === 'listening') return <Card />;
  return (
    <ul className="replies">
      {replies.map((r, i) => (
        <li key={r.text} style={{ '--i': i } as React.CSSProperties}>
          <button type="button" className="link" onClick={() => choose(r)} data-first={i ? undefined : ''}>{r.text}</button>
        </li>
      ))}
    </ul>
  );
}

function Ask() {
  const { step, phase, ask, activity } = useStore();
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const label = step && step !== 'review' ? dialogue.contact[step].label : 'Say something to Hollis';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !step) return;
    ask(text);
    setText('');
  };
  return (
    <form className="ask" onSubmit={submit}>
      <label htmlFor="say">{label}</label>
      <input
        id="say" ref={input} value={text} maxLength={400} autoComplete="off" enterKeyHint="send"
        disabled={phase === 'waking'}
        onChange={(e) => {
          setText(e.target.value);
          activity();
        }}
        onFocus={() => bridge.watch(() => input.current?.getBoundingClientRect() ?? null)}
        onBlur={() => bridge.watch(null)}
      />
      <button type="submit" className="link">Say it</button>
    </form>
  );
}

function Card() {
  const { brief, status, copyBrief, sendBrief, goTo, choose } = useStore();
  const { email, endpoint } = site.contact;
  const mail = `mailto:${email}?subject=${encodeURIComponent(`A brief from ${brief.name}`)}&body=${encodeURIComponent(briefText(brief))}`;
  return (
    <div className="card">
      <dl>
        <div><dt>Name</dt><dd>{brief.name}</dd></div>
        <div><dt>Need</dt><dd>{brief.need}</dd></div>
        <div><dt>Budget</dt><dd>{brief.budget}</dd></div>
      </dl>
      <div className="card__act">
        {endpoint && <button type="button" className="link" onClick={sendBrief}>Send it</button>}
        {email && <a className="link" href={mail}>Email it</a>}
        <button type="button" className="link" onClick={copyBrief} data-first>Copy the card</button>
        <button type="button" className="link" onClick={() => goTo('contact')}>Start the card again</button>
        <button type="button" className="link" onClick={() => choose({ text: 'I’m done', to: 'home' })}>I’m done</button>
      </div>
      <p className="status" role="status">{status}</p>
    </div>
  );
}
