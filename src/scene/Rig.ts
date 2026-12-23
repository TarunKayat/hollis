import { Euler, Mesh, MeshStandardMaterial, Object3D, Quaternion, Vector3 } from 'three';
import type { Cable } from './Cable';
import { NODES, type NodeName } from './model';
import type { Screen } from './screen';

export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const rad = (d: number) => (d * Math.PI) / 180;
const HEAD_YAW = rad(30);
const HEAD_PITCH = rad(18);

class Spring {
  v = 0;
  constructor(public k: number, public c: number, public x = 0) {}
  step(target: number, dt: number) {
    this.v += ((target - this.x) * this.k - this.v * this.c) * dt;
    this.x += this.v * dt;
  }
}

/** Pose channels. GSAP tweens these when the state changes; springs do the rest. */
export const asleepPose = {
  /** picture tube: 0 off, 1 warm */
  on: 0,
  /** eyelids: 0 open, 1 shut */
  lid: 1,
  /** head hanging forward */
  droop: 1,
  /** eyes curve into a smile */
  smile: 0,
  /** eyes shrink and juggle */
  think: 0,
  /** head thrown back, shoulders up */
  yawn: 0,
  /** head tilted to one side */
  tilt: 0,
};
export type Pose = typeof asleepPose;

export interface RigInput {
  yaw: number;
  pitch: number;
  awake: boolean;
  speaking: boolean;
  thinking: boolean;
  reduced: boolean;
}

/** Drives any model that has the agreed node names, relative to its rest pose. */
export class Rig {
  readonly pose: Pose = { ...asleepPose };
  readonly headWorld = new Vector3(0, 1.2, 0.6);

  private nodes = {} as Record<NodeName, Object3D>;
  private rest = new Map<Object3D, { q: Quaternion; p: Vector3 }>();
  private screen: Screen;
  private lamp: MeshStandardMaterial | null = null;
  private cables: Cable[];

  // Eyes are light, the head is a heavy box on a neck, the shoulders heavier still.
  private eyeX = new Spring(300, 30);
  private eyeY = new Spring(300, 30);
  private yaw = new Spring(42, 8.6);
  private pitch = new Spring(42, 8.6);
  private roll = new Spring(34, 7);
  private bodyYaw = new Spring(13, 5.6);
  private bodyRoll = new Spring(16, 6);
  private whipX = new Spring(190, 3.4);
  private whipZ = new Spring(190, 3.4);
  private nod = new Spring(120, 13);

  private beat = 0;
  private talk = 0;
  private glitch = 0;
  private blink = 1;
  private nextBlink = 3;
  private nextGlitch = 6;
  private e = new Euler();
  private q = new Quaternion();

  constructor(root: Object3D) {
    for (const name of NODES) {
      const o = (this.nodes[name] = root.getObjectByName(name)!);
      this.rest.set(o, { q: o.quaternion.clone(), p: o.position.clone() });
    }
    this.screen = this.nodes.screen.userData.screen as Screen;
    const lamp = root.getObjectByName('lamp');
    if (lamp instanceof Mesh && lamp.material instanceof MeshStandardMaterial) this.lamp = lamp.material;
    this.cables = (root.userData.cables as Cable[] | undefined) ?? [];
  }

  /** One spoken word. */
  pulse(strength = 1) {
    this.beat = Math.min(1.3, this.beat + strength);
  }
  /** A burst of interference. */
  flutter() {
    this.glitch = 1;
  }

  private turn(o: Object3D, x: number, y: number, z: number) {
    o.quaternion.copy(this.rest.get(o)!.q).multiply(this.q.setFromEuler(this.e.set(x, y, z, 'YXZ')));
  }

  update(dt: number, time: number, input: RigInput) {
    const { pose, nodes: n } = this;
    const live = input.reduced ? 0 : 1;
    this.schedule(dt, input);
    const attention = 1 - pose.droop;
    const yaw = input.yaw * attention, pitch = input.pitch * attention;
    const breath = Math.sin(time * (input.awake ? 1.45 : 0.95));

    let left = Math.min(dt, 0.05);
    while (left > 1e-5) {
      const h = Math.min(1 / 120, left);
      left -= h;
      this.bodyYaw.step(clamp(yaw * 0.22, -0.16, 0.16) * live, h);
      this.yaw.step(clamp(yaw * 0.92 - this.bodyYaw.x, -HEAD_YAW, HEAD_YAW) * (live || 0.4), h);
      this.pitch.step(clamp(pitch * 0.9, -HEAD_PITCH, HEAD_PITCH) * (live || 0.4), h);
      this.eyeX.step(clamp((yaw - this.yaw.x - this.bodyYaw.x) * 2.1 + yaw * 0.35, -1, 1), h);
      this.eyeY.step(clamp((pitch - this.pitch.x) * 2.1 + pitch * 0.4, -1, 1), h);
      this.roll.step(pose.tilt * 0.15 - this.yaw.x * 0.1, h);
      this.bodyRoll.step(pose.tilt * -0.025 - this.yaw.x * 0.03, h);
      this.nod.step(this.beat * 0.07 * live, h);
      this.whipX.step((this.pitch.v * 0.07 + this.nod.v * 0.12) * live, h);
      this.whipZ.step((this.yaw.v * 0.075 + this.roll.v * 0.07) * live, h);
    }
    this.yaw.x = clamp(this.yaw.x, -HEAD_YAW, HEAD_YAW);
    this.pitch.x = clamp(this.pitch.x, -HEAD_PITCH, HEAD_PITCH);
    this.beat *= Math.exp(-dt * 8);
    this.glitch *= Math.exp(-dt * 5);
    this.talk += ((input.speaking ? 0.3 + this.beat : 0) - this.talk) * (1 - Math.exp(-dt * 16));

    // Breathing lifts the shoulders; the head rides on top and lags a little.
    this.turn(n.body, breath * 0.007 * live, this.bodyYaw.x, this.bodyRoll.x);
    n.body.position.copy(this.rest.get(n.body)!.p);
    n.body.position.y += breath * 0.011 * live + pose.yawn * 0.05 - pose.droop * 0.03;
    // The hanging head and the yawn are staged poses on top of clamped tracking.
    this.turn(
      n.head,
      -this.pitch.x + this.nod.x + pose.droop * 0.36 - pose.yawn * 0.27 + Math.sin(time * 1.45 - 0.6) * 0.009 * live,
      this.yaw.x + pose.droop * 0.12,
      this.roll.x + pose.droop * 0.07,
    );
    this.turn(n.aerial, this.whipX.x, 0, this.whipZ.x);
    n.head.updateWorldMatrix(true, true);
    n.screen.getWorldPosition(this.headWorld);
    if (live || time < 1) for (const c of this.cables) c.update(dt);

    const u = this.screen.uniforms;
    u.uTime.value = live ? time : 0;
    u.uOn.value = pose.on;
    u.uOpen.value = 1 - Math.max(pose.lid, this.blinkAmount(), pose.yawn * 0.9);
    u.uSmile.value = pose.smile;
    u.uThink.value = pose.think * live;
    u.uGaze.value.set(this.eyeX.x, this.eyeY.x);
    u.uTalk.value = this.talk > 0.03 ? this.talk * (live || 0.5) : 0;
    u.uTilt.value = -this.roll.x * 0.35;
    u.uGlitch.value = this.glitch * live;
    if (this.lamp) this.lamp.emissiveIntensity = input.awake ? 2.4 + this.beat * 2 : 0.35 + 0.5 * live * (0.5 + 0.5 * breath);
  }

  private blinkAmount() {
    const d = 0.2;
    return this.blink < d ? Math.sin((this.blink / d) * Math.PI) : 0;
  }

  private schedule(dt: number, input: RigInput) {
    this.blink += dt;
    if (!input.awake) return;
    if ((this.nextBlink -= dt) < 0) {
      this.blink = 0;
      this.nextBlink = Math.random() < 0.18 ? 0.3 : 2 + Math.random() * 4.5;
    }
    if (!input.reduced && (this.nextGlitch -= dt) < 0) {
      this.glitch = Math.max(this.glitch, 0.35);
      this.nextGlitch = 7 + Math.random() * 9;
    }
  }
}
