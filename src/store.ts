import { create } from 'zustand';
import { bridge } from './bridge';
import { dialogue, extractName, fill, isCancel, pick, topic, understand, type Reply } from './dialogue';
import { site } from './site.config';
import { sound } from './sound';

export type Phase = 'asleep' | 'waking' | 'greeting' | 'listening' | 'thinking' | 'speaking';
export type Step = 'name' | 'need' | 'budget' | 'review';
export interface Brief { name: string; need: string; budget: string }
export interface Entry { id: number; who: 'hollis' | 'you'; text: string }

interface State {
  phase: Phase;
  line: { id: number; text: string; full: boolean } | null;
  history: Entry[];
  replies: Reply[];
  step: Step | null;
  brief: Brief;
  soundOn: boolean;
  status: string;

  wake: () => void;
  restart: () => void;
  choose: (reply: Reply) => void;
  ask: (text: string) => void;
  goTo: (id: string) => void;
  /** Finish the current line at once, or move on from it. */
  skip: () => void;
  lineDone: (id: number) => void;
  toggleSound: () => void;
  copyBrief: () => Promise<void>;
  sendBrief: () => Promise<void>;
  activity: () => void;
}

const BORED_AFTER = 25_000;
const EMPTY: Brief = { name: '', need: '', budget: '' };

let nextId = 1;
/** Each new exchange takes a fresh ticket; older ones notice and stop. */
let ticket = 0;
let resolveLine: (() => void) | null = null;
let resolveWait: (() => void) | null = null;
let lastActivity = Date.now();
let resume: Reply[] = dialogue.home;

const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      if (resolveWait === done) resolveWait = null;
      resolve();
    }
    resolveWait = done;
  });

export const useStore = create<State>((set, get) => {
  /** Retire the current line to the history drawer. */
  const shelve = (extra?: Entry) =>
    set((s) => ({
      line: null,
      history: [
        ...s.history,
        ...(s.line ? [{ id: s.line.id, who: 'hollis' as const, text: s.line.text }] : []),
        ...(extra ? [extra] : []),
      ],
    }));

  const begin = () => {
    ticket++;
    resolveLine = null;
    resolveWait = null;
    lastActivity = Date.now();
    return ticket;
  };

  const listen = (replies: Reply[]) => {
    resume = replies;
    lastActivity = Date.now();
    set({ phase: 'listening', replies });
    bridge.to({ lid: 0.08, tilt: 0.45, smile: 0, think: 0 }, 0.7);
  };

  /** Say each line in turn. Resolves false if something interrupted him. */
  const say = async (mine: number, lines: string[], phase: 'greeting' | 'speaking' = 'speaking') => {
    for (let i = 0; i < lines.length; i++) {
      if (get().line) shelve();
      set({ phase, replies: [], line: { id: nextId++, text: lines[i], full: false } });
      bridge.to({ lid: 0, tilt: i % 2 ? -0.35 : 0.15, think: 0 }, 0.45);
      await new Promise<void>((r) => (resolveLine = r));
      if (mine !== ticket) return false;
      if (i < lines.length - 1) {
        await wait(900 + lines[i].length * 22);
        if (mine !== ticket) return false;
      }
    }
    return true;
  };

  const think = async (mine: number, ms = 750 + Math.random() * 500) => {
    set({ phase: 'thinking', replies: [] });
    bridge.to({ think: 1, smile: 0, tilt: -0.9 }, 0.35);
    sound.think();
    await wait(ms);
    return mine === ticket;
  };

  const delight = () => {
    bridge.to({ smile: 1 }, 0.3);
    bridge.flutter();
    sound.happy();
    bridge.to({ smile: 0 }, 0.4, 'power2.inOut', 2.6);
  };

  const sleep = () => {
    begin();
    if (get().line) shelve();
    set({ phase: 'asleep', replies: [] });
    sound.powerDown();
    bridge.to({ lid: 1, tilt: 0, yawn: 0, smile: 0, think: 0 }, 0.9);
    bridge.to({ droop: 1 }, 1.7, 'power2.inOut', 0.3);
    bridge.to({ on: 0 }, 0.9, 'power2.in', 0.9);
  };

  const cancelReply: Reply = { text: dialogue.contact.cancel, to: 'cancel' };
  const optionsFor = (step: Step): Reply[] => {
    const options = step === 'need' ? dialogue.contact.need.options : step === 'budget' ? dialogue.contact.budget.options : [];
    // Budget already has four answers; typing "never mind" still works there.
    return [...options.map((text) => ({ text, to: 'answer' })), ...(options.length < 4 ? [cancelReply] : [])];
  };

  const askStep = async (mine: number, step: Step, retry = false) => {
    const copy = dialogue.contact[step];
    const text = retry && 'retry' in copy ? copy.retry : copy.ask;
    set({ step, status: '' });
    if (await say(mine, [fill(text, { ...get().brief })])) listen(step === 'review' ? [] : optionsFor(step));
  };

  /** One answer in the contact flow. */
  const answer = async (mine: number, step: Step, raw: string) => {
    const text = raw.trim().slice(0, 400);
    if (!(await think(mine, 600))) return;
    if (step === 'name') {
      const name = extractName(text);
      if (!name) return askStep(mine, 'name', true);
      set((s) => ({ brief: { ...s.brief, name } }));
      return askStep(mine, 'need');
    }
    if (step === 'need') {
      if (text.length < 3) return askStep(mine, 'need', true);
      set((s) => ({ brief: { ...s.brief, need: text } }));
      return askStep(mine, 'budget');
    }
    if (!text) return askStep(mine, 'budget', true);
    set((s) => ({ brief: { ...s.brief, budget: text } }));
    delight();
    return askStep(mine, 'review');
  };

  const open = async (mine: number, id: string) => {
    if (id === 'contact') {
      set({ brief: EMPTY });
      if (await think(mine)) await askStep(mine, 'name');
      return;
    }
    set({ step: null });
    if (id === 'cancel') {
      if (await say(mine, [dialogue.contact.cancelled])) listen(dialogue.home);
      return;
    }
    if (id === 'sleep') {
      if (await think(mine, 400) && (await say(mine, [dialogue.goodnight]))) {
        await wait(900);
        if (mine === ticket) sleep();
      }
      return;
    }
    if (!(await think(mine))) return;
    const t = topic(id);
    if (t?.mood === 'happy') delight();
    if (await say(mine, t ? t.say : [pick(dialogue.fallbacks)])) listen(t ? t.replies : dialogue.home);
  };

  const wakeUp = async (lines: string[], replies: () => Reply[]) => {
    const mine = begin();
    set({ phase: 'waking' });
    sound.powerUp();
    bridge.to({ on: 1 }, 1.5, 'power1.inOut', 0.15);
    bridge.to({ droop: 0 }, 1.5, 'back.out(1.3)', 0.55);
    bridge.to({ lid: 0.6 }, 0.4, 'power2.out', 1.2);
    bridge.to({ lid: 0 }, 0.35, 'power3.out', 1.95);
    await wait(2400);
    if (mine !== ticket) return;
    bridge.flutter();
    if (await say(mine, lines, 'greeting')) listen(replies());
  };

  // Boredom: a yawn after 25 quiet seconds, then sleep unless someone stirs.
  setInterval(async () => {
    if (get().phase !== 'listening' || document.hidden) return;
    if (Date.now() - lastActivity < BORED_AFTER) return;
    const mine = begin();
    const since = lastActivity;
    const replies = resume;
    bridge.to({ yawn: 1 }, 1.1);
    bridge.to({ yawn: 0 }, 0.9, 'power2.inOut', 1.9);
    sound.yawn();
    if (!(await say(mine, [pick(dialogue.yawns)]))) return;
    await wait(2600);
    if (mine !== ticket) return;
    if (lastActivity > since) listen(replies);
    else sleep();
  }, 1000);

  return {
    phase: 'asleep',
    line: null,
    history: [],
    replies: [],
    step: null,
    brief: EMPTY,
    soundOn: false,
    status: '',

    wake: () => {
      if (get().phase !== 'asleep') return;
      const { history } = get();
      if (history.length) void wakeUp([pick(dialogue.rewake)], () => resume);
      else void wakeUp([pick(dialogue.greetings)], () => dialogue.home);
    },
    restart: () => {
      const asleep = get().phase === 'asleep';
      begin();
      sound.click();
      set({ line: null, history: [], replies: [], step: null, brief: EMPTY, status: '' });
      resume = dialogue.home;
      if (asleep) return get().wake();
      const mine = ticket;
      void (async () => {
        // Off and on again. It works on everything.
        set({ phase: 'waking' });
        bridge.to({ on: 0, droop: 0.6, lid: 1, yawn: 0, smile: 0, think: 0, tilt: 0 }, 0.7);
        await wait(950);
        if (mine === ticket) void wakeUp([pick(dialogue.greetings)], () => dialogue.home);
      })();
    },
    choose: (reply) => {
      const mine = begin();
      const { step } = get();
      sound.click();
      shelve({ id: nextId++, who: 'you', text: reply.text });
      if (reply.to === 'answer' && step) void answer(mine, step, reply.text);
      else void open(mine, reply.to);
    },
    ask: (text) => {
      const { step, phase } = get();
      if (phase === 'asleep' || phase === 'waking') return;
      const mine = begin();
      sound.click();
      shelve({ id: nextId++, who: 'you', text: text.trim() });
      if (step && step !== 'review') {
        if (isCancel(text)) void open(mine, 'cancel');
        else void answer(mine, step, text);
      } else void open(mine, understand(text) ?? 'unknown');
    },
    goTo: (id) => {
      const { phase } = get();
      const mine = begin();
      sound.click();
      if (phase === 'asleep') {
        bridge.to({ droop: 0, on: 1, lid: 0 }, 1.2, 'power2.out');
        sound.powerUp();
      }
      shelve();
      void open(mine, id);
    },
    skip: () => {
      const { line } = get();
      if (resolveWait && (get().phase === 'speaking' || get().phase === 'greeting')) resolveWait();
      else if (line && !line.full) set({ line: { ...line, full: true } });
    },
    lineDone: (id) => {
      if (get().line?.id !== id) return;
      resolveLine?.();
      resolveLine = null;
    },
    toggleSound: () => {
      const on = !get().soundOn;
      sound.enable(on);
      set({ soundOn: on });
      if (on) sound.click();
    },
    copyBrief: async () => {
      const { ask: _ask, ...copy } = dialogue.contact.review;
      try {
        await navigator.clipboard.writeText(briefText(get().brief));
        set({ status: copy.copied });
        sound.click();
      } catch {
        set({ status: copy.copyFailed });
      }
    },
    sendBrief: async () => {
      const mine = ticket;
      try {
        const response = await fetch(site.contact.endpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(get().brief),
        });
        if (!response.ok) throw new Error(String(response.status));
        if (mine !== ticket) return;
        const next = begin();
        delight();
        set({ step: null });
        if (await say(next, [dialogue.contact.review.sent])) listen(dialogue.home);
      } catch {
        set({ status: dialogue.contact.review.failed });
      }
    },
    activity: () => {
      lastActivity = Date.now();
    },
  };
});

export const briefText = (b: Brief) => `Name: ${b.name}\nNeed: ${b.need}\nBudget: ${b.budget}`;
