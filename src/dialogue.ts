import data from './dialogue.json';

export interface Reply { text: string; to: string }
export interface Topic { say: string[]; replies: Reply[]; mood?: 'happy' }

export const dialogue = data;

const topics = data.topics as Record<string, { say: string[]; replies: Reply[] | string; mood?: string }>;

export function topic(id: string): Topic | null {
  const t = topics[id];
  if (!t) return null;
  return {
    say: t.say,
    mood: t.mood === 'happy' ? 'happy' : undefined,
    replies: typeof t.replies === 'string' ? data.home : t.replies,
  };
}

/** Pick at random without repeating the previous choice from the same list. */
const last = new Map<readonly string[], number>();
export function pick(list: readonly string[]): string {
  let i = Math.floor(Math.random() * list.length);
  if (list.length > 1 && i === last.get(list)) i = (i + 1) % list.length;
  last.set(list, i);
  return list[i];
}

export const fill = (text: string, values: Record<string, string>) =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? '');

const normalise = (s: string) =>
  ` ${s.toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;

/** Match free text to a topic. Longer phrases beat shorter ones. */
export function understand(input: string): string | null {
  const text = normalise(input);
  let best: string | null = null;
  let score = 0;
  for (const { to, words } of data.intents) {
    for (const w of words) {
      const phrase = normalise(w);
      const value = phrase.trim().split(' ').length * 10 + phrase.length / 10;
      if (text.includes(phrase) && value > score) {
        score = value;
        best = to;
      }
    }
  }
  return best;
}

export const isCancel = (s: string) => /^\s*(never ?mind|cancel|stop|forget it|no thanks?|go back|back)\W*$/i.test(s);

/** "Hi, my name is Ada." becomes "Ada". */
export function extractName(input: string): string {
  return input
    .trim()
    .replace(/^(hi|hello|hey)\b[\s,!.]*/i, '')
    .replace(/^(my name is|my name’s|my name's|i am|i’m|i'm|it’s|it's|it is|call me|this is)\s+/i, '')
    .replace(/[.!,\s]+$/, '')
    .slice(0, 60);
}
