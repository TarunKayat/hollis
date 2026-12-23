import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { noise } from './textures';

/** Horizontal slices of the torso: y, half width, half depth, forward offset. */
const SECTIONS = [
  [0.34, 0.375, 0.36, 0.03], [0.16, 0.385, 0.37, 0.01], [0.03, 0.43, 0.39, -0.02], [-0.06, 0.56, 0.42, -0.05],
  [-0.14, 0.76, 0.44, -0.07], [-0.23, 0.99, 0.455, -0.08], [-0.33, 1.19, 0.47, -0.08], [-0.46, 1.345, 0.49, -0.07],
  [-0.64, 1.45, 0.525, -0.05], [-0.9, 1.51, 0.57, -0.02], [-1.25, 1.53, 0.615, 0], [-1.7, 1.51, 0.63, 0], [-2.3, 1.46, 0.62, 0],
];

function sectionAt(k: number) {
  const n = SECTIONS.length - 1;
  const x = Math.min(Math.max(k, 0), 1) * n;
  const i = Math.min(Math.floor(x), n - 1), t = x - i;
  const g = (j: number) => SECTIONS[Math.min(Math.max(j, 0), n)];
  const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
  return a.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3));
}

const bell = (x: number, w: number) => Math.exp(-((x / w) ** 2));
const ramp = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function surface(k: number, a: number, out: Vector3) {
  const [y, rx, rz, z0] = sectionAt(k);
  const c = Math.cos(a), s = Math.sin(a);
  const e = 2 / (2 + 0.5 * ramp(-0.3, -1, y));
  let x = Math.sign(s) * Math.abs(s) ** e * rx;
  let z = Math.sign(c) * Math.abs(c) ** e * rz;
  const ax = Math.abs(x), front = c > 0 ? 1 : 0.6;
  const low = ramp(-0.62, -1.15, y);
  // The arm hangs beside the chest, leaving a soft crease between them.
  z *= 1 - 0.3 * bell(ax - 1.05, 0.085) * low;
  z += Math.sign(c) * 0.055 * bell(ax - 1.3, 0.16) * low;
  // Chest and collarbones.
  if (c > 0) {
    z += 0.13 * bell(ax - 0.48, 0.4) * bell(y + 1.15, 0.45);
    z += 0.022 * bell(y + 0.3 - ax * 0.12, 0.05) * ramp(0.2, 0.45, ax) * (1 - ramp(0.85, 1.05, ax));
    z -= 0.05 * bell(ax, 0.12) * bell(y + 0.17, 0.12);
  }
  // Drapery: pulls that run from the armpits and gather below the neck.
  const pull = Math.sin((y * 1.1 + ax * 1.5) * 17 + noise(ax * 3 + 9, y * 3 + 40) * 5);
  const fold = pull * 0.017 * bell(ax - 0.9, 0.3) * ramp(-0.4, -0.8, y) * front;
  const slack = (noise(x * 2.6 + 20, y * 3.4 + 20) - 0.5) * 0.045 * ramp(-0.15, -0.6, y);
  const ring = Math.sin(y * 42 + noise(x * 4 + 30, 7) * 4) * 0.009 * bell(y - 0.02, 0.1);
  const len = Math.hypot(x / rx, z / rz) || 1;
  const push = fold + slack + ring;
  x += (x / rx / len) * push;
  z += (z / rz / len) * push;
  return out.set(x, y, z + z0);
}

export function bustGeometry(rows: number, cols: number) {
  const pos: number[] = [], uv: number[] = [], color: number[] = [], index: number[] = [];
  const p = new Vector3(), q = new Vector3();
  const travelled = new Array(cols + 1).fill(0);
  for (let i = 0; i <= rows; i++) {
    const k = i / rows;
    for (let j = 0; j <= cols; j++) {
      const a = (j / cols) * Math.PI * 2 + Math.PI;
      surface(k, a, p);
      if (i) travelled[j] += p.distanceTo(q.fromArray(pos, ((i - 1) * (cols + 1) + j) * 3));
      pos.push(p.x, p.y, p.z);
      // Stitches keep their size: columns by angle, rows by distance along the cloth.
      uv.push((j / cols) * 20, -travelled[j] / 0.4);
      // Baked occlusion where the head and collar block the studio light.
      const near = bell(p.y - 0.1, 0.24) * 0.42 + bell(Math.abs(p.x) - 1.04, 0.07) * ramp(-0.65, -1.1, p.y) * 0.4;
      const o = 1 - Math.min(0.6, near);
      color.push(o, o, o);
      if (i < rows && j < cols) {
        const m = i * (cols + 1) + j, n = m + cols + 1;
        index.push(m, n, m + 1, m + 1, n, n + 1);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new Float32BufferAttribute(color, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Folded roll neck: ribbed, slumped, slightly uneven. */
export function rollNeck(cols: number) {
  const path = [[0.36, 0.02], [0.4, 0.2], [0.405, 0.38], [0.425, 0.455], [0.468, 0.46], [0.492, 0.4], [0.505, 0.22], [0.515, 0.07], [0.495, 0.015], [0.455, 0.02]];
  const rows = 54, pos: number[] = [], uv: number[] = [], index: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const x = (i / rows) * (path.length - 1), k = Math.min(Math.floor(x), path.length - 2), t = x - k;
    const s = t * t * (3 - 2 * t) * 0.4 + t * 0.6;
    const r0 = path[k][0] + (path[k + 1][0] - path[k][0]) * s, y0 = path[k][1] + (path[k + 1][1] - path[k][1]) * s;
    for (let j = 0; j <= cols; j++) {
      const a = (j / cols) * Math.PI * 2 + Math.PI;
      const rib = Math.abs(Math.sin(a * 44)) ** 0.6 * 0.013;
      const slump = Math.sin(y0 * 30 + Math.sin(a * 2) * 1.6 + noise(a * 1.5 + 8, 3) * 2) * 0.012 * ramp(0.02, 0.2, y0);
      const r = r0 * 0.94 + rib + slump + 0.014 * Math.sin(a * 2 + 0.7);
      pos.push(Math.sin(a) * r, y0 - 0.05 + 0.022 * Math.sin(a + 0.6) - 0.05 * Math.max(0, Math.cos(a)), Math.cos(a) * r * 0.98 + 0.02);
      uv.push((j / cols) * 5, (i / rows) * 2);
      if (i < rows && j < cols) {
        const m = i * (cols + 1) + j, n = m + cols + 1;
        index.push(m, m + 1, n, m + 1, n + 1, n);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Push a point out of the body so cables rest on the jumper. */
export function keepOutside(p: Vector3, margin: number) {
  if (p.y > 0.45 || p.y < -2.2) return;
  let i = 0;
  while (i < SECTIONS.length - 2 && SECTIONS[i + 1][0] > p.y) i++;
  const a = SECTIONS[i], b = SECTIONS[i + 1];
  const t = Math.min(1, Math.max(0, (p.y - a[0]) / (b[0] - a[0])));
  const collar = p.y > -0.05 ? 0.14 : 0;
  const rx = a[1] + (b[1] - a[1]) * t + margin + collar, rz = a[2] + (b[2] - a[2]) * t + margin + collar + 0.05;
  const z0 = a[3] + (b[3] - a[3]) * t;
  const d = Math.hypot(p.x / rx, (p.z - z0) / rz);
  if (d < 1 && d > 1e-3) {
    p.x /= d;
    p.z = z0 + (p.z - z0) / d;
  }
}
