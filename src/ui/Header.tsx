import { useRef } from 'react';
import { site } from '../site.config';
import { sound } from '../sound';
import { useStore } from '../store';

const TOPICS = [
  ['work', 'Work'], ['services', 'Services'], ['about', 'About'], ['contact', 'Contact'],
] as const;

export function Header() {
  const { soundOn, toggleSound, restart, goTo } = useStore();
  const menu = useRef<HTMLDialogElement>(null);
  const close = () => menu.current?.close();
  return (
    <header className="bar">
      <h1 className="logo"><img src={site.logo} alt="" width="34" height="34" />{site.name}</h1>
      <div className="bar__tools">
        <button type="button" className="tool" aria-haspopup="dialog" onClick={() => { sound.click(); menu.current?.showModal(); }}>Menu</button>
        <button type="button" className="tool" onClick={restart}>Start over</button>
        <button type="button" className="tool switch" role="switch" aria-checked={soundOn} onClick={toggleSound}>
          Sound<i aria-hidden="true" />
        </button>
      </div>
      <dialog ref={menu} className="menu" aria-label="Menu" onClick={(e) => e.target === menu.current && close()}>
        <div>
          <button type="button" className="tool" onClick={close}>Close</button>
          <ul>
            {TOPICS.map(([id, label]) => (
              <li key={id}><button type="button" onClick={() => { close(); goTo(id); }}>{label}</button></li>
            ))}
          </ul>
          <p>Hollis will tell you about it. There’s no mute.</p>
        </div>
      </dialog>
    </header>
  );
}
