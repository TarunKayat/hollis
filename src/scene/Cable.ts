import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Mesh, Object3D, Vector3, type Material } from 'three';
import { keepOutside } from './bust';

const NODES = 13;

/** A hanging lead: a small rope simulation skinned as a tube or a coiled cord. */
export class Cable {
  readonly mesh: Mesh;
  private p: Vector3[] = [];
  private old: Vector3[] = [];
  private a = new Vector3();
  private b = new Vector3();
  private aOut = new Vector3();
  private bOut = new Vector3();
  private link: number;
  private carry = 0;
  private rings: number;
  private curve: CatmullRomCurve3;

  constructor(
    private from: { node: Object3D; at: Vector3; out: Vector3 },
    private to: { node: Object3D; at: Vector3; out: Vector3 },
    private look: { length: number; radius: number; coil?: { turns: number; radius: number } },
    material: Material,
    private sides = 7,
  ) {
    this.link = look.length / (NODES - 1);
    this.rings = look.coil ? look.coil.turns * 12 : 44;
    for (let i = 0; i < NODES; i++) {
      this.p.push(new Vector3());
      this.old.push(new Vector3());
    }
    this.curve = new CatmullRomCurve3(this.p);
    const g = new BufferGeometry();
    const count = (this.rings + 1) * (sides + 1);
    g.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(count * 3), 3));
    const index: number[] = [];
    for (let i = 0; i < this.rings; i++) for (let j = 0; j < sides; j++) {
      const m = i * (sides + 1) + j, n = m + sides + 1;
      index.push(m, m + 1, n, m + 1, n + 1, n);
    }
    g.setIndex(index);
    this.mesh = new Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
  }

  private anchors() {
    const { from, to } = this;
    from.node.localToWorld(this.a.copy(from.at));
    from.node.localToWorld(this.aOut.copy(from.at).add(from.out));
    to.node.localToWorld(this.b.copy(to.at));
    to.node.localToWorld(this.bOut.copy(to.at).add(to.out));
  }

  settle() {
    this.anchors();
    this.p.forEach((p, i) => {
      const t = i / (NODES - 1);
      p.lerpVectors(this.a, this.b, t);
      p.y -= Math.sin(Math.PI * t) * this.look.length * 0.3;
      p.z += Math.sin(Math.PI * t) * 0.15 * Math.sign(this.a.z || 1);
      this.old[i].copy(p);
    });
    for (let i = 0; i < 160; i++) this.step(1 / 60);
    this.skin();
  }

  update(dt: number) {
    this.anchors();
    this.carry = Math.min(this.carry + dt, 0.05);
    let moved = false;
    while (this.carry >= 1 / 60) {
      this.carry -= 1 / 60;
      this.step(1 / 60);
      moved = true;
    }
    if (moved) this.skin();
  }

  private step(h: number) {
    const { p, old, link } = this;
    for (let i = 1; i < NODES - 1; i++) {
      const n = p[i], o = old[i];
      const vx = (n.x - o.x) * 0.962, vy = (n.y - o.y) * 0.962, vz = (n.z - o.z) * 0.962;
      o.copy(n);
      n.x += vx;
      n.y += vy - 8.5 * h * h;
      n.z += vz;
    }
    for (let k = 0; k < 9; k++) {
      p[0].copy(this.a);
      p[1].lerp(this.aOut, 0.5);
      p[NODES - 1].copy(this.b);
      p[NODES - 2].lerp(this.bOut, 0.35);
      for (let i = 1; i < NODES; i++) {
        const u = p[i - 1], w = p[i];
        const dx = w.x - u.x, dy = w.y - u.y, dz = w.z - u.z;
        const d = Math.hypot(dx, dy, dz) || 1e-5;
        const s = ((d - link) / d) * 0.5;
        if (i > 1) { u.x += dx * s; u.y += dy * s; u.z += dz * s; }
        if (i < NODES - 1) { w.x -= dx * s; w.y -= dy * s; w.z -= dz * s; }
      }
      // Bending stiffness keeps it from kinking.
      for (let i = 1; i < NODES - 1; i++) {
        const u = p[i - 1], w = p[i + 1], n = p[i];
        n.x += ((u.x + w.x) / 2 - n.x) * 0.12;
        n.y += ((u.y + w.y) / 2 - n.y) * 0.12;
        n.z += ((u.z + w.z) / 2 - n.z) * 0.12;
      }
      for (let i = 2; i < NODES - 2; i++) keepOutside(p[i], 0.03);
    }
  }

  private skin() {
    const { rings, sides, look, curve } = this;
    const pos = this.mesh.geometry.attributes.position as BufferAttribute;
    const nor = this.mesh.geometry.attributes.normal as BufferAttribute;
    const centres: Vector3[] = [];
    const side = new Vector3(1, 0, 0), T = new Vector3(), N = new Vector3(), B = new Vector3();
    for (let i = 0; i <= rings; i++) {
      const t = i / rings;
      const c = curve.getPoint(t);
      if (look.coil) {
        curve.getTangent(t, T);
        N.copy(side).addScaledVector(T, -side.dot(T)).normalize();
        side.copy(N);
        B.crossVectors(T, N);
        const ease = Math.min(1, Math.min(t, 1 - t) * 9);
        const a = t * look.coil.turns * Math.PI * 2, r = look.coil.radius * ease;
        c.addScaledVector(N, Math.cos(a) * r).addScaledVector(B, Math.sin(a) * r);
      }
      centres.push(c);
    }
    side.set(0.3, 0.2, 1).normalize();
    for (let i = 0; i <= rings; i++) {
      T.subVectors(centres[Math.min(i + 1, rings)], centres[Math.max(i - 1, 0)]).normalize();
      N.copy(side).addScaledVector(T, -side.dot(T)).normalize();
      side.copy(N);
      B.crossVectors(T, N);
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = i * (sides + 1) + j;
        const nx = N.x * c + B.x * s, ny = N.y * c + B.y * s, nz = N.z * c + B.z * s;
        nor.setXYZ(k, nx, ny, nz);
        pos.setXYZ(k, centres[i].x + nx * look.radius, centres[i].y + ny * look.radius, centres[i].z + nz * look.radius);
      }
    }
    pos.needsUpdate = nor.needsUpdate = true;
  }
}
