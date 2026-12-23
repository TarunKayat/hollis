import gsap from 'gsap';
import { prefs } from './prefs';
import type { Pose, Rig } from './scene/Rig';

/**
 * The one link between the conversation and the character. State changes pose
 * him through here; without WebGL there is no rig and every call is a no-op.
 */
const WANDER_AFTER = 7000;
const TOUCH_LINGER = 2200;

let rig: Rig | null = null;
let pose: Partial<Pose> = {};
let pointer: { x: number; y: number; at: number; touch: boolean } | null = null;
let focus: (() => DOMRect | null) | null = null;

export const bridge = {
  attach(next: Rig) {
    rig = next;
    Object.assign(rig.pose, pose);
  },
  detach() {
    rig = null;
  },
  get rig() {
    return rig;
  },
  /** Ease towards a pose. Remembered, so a model that loads late still matches. */
  to(target: Partial<Pose>, duration = 0.8, ease = 'power2.inOut', delay = 0) {
    pose = { ...pose, ...target };
    if (!rig) return;
    gsap.to(rig.pose, { ...target, duration: prefs.reduced ? Math.min(duration, 0.35) : duration, ease, delay, overwrite: 'auto' });
  },
  pulse: (strength?: number) => rig?.pulse(strength),
  flutter: () => rig?.flutter(),

  point(x: number, y: number, touch: boolean) {
    pointer = { x, y, at: performance.now(), touch };
  },
  /** While someone types, he reads over their shoulder. */
  watch(getRect: (() => DOMRect | null) | null) {
    focus = getRect;
  },
  gaze(now: number): { x: number; y: number } | null {
    const r = focus?.();
    if (r) return { x: r.left + r.width * 0.5, y: r.top };
    if (!pointer || now - pointer.at > (pointer.touch ? TOUCH_LINGER : WANDER_AFTER)) return null;
    return pointer;
  },
};
