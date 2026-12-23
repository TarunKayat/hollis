import {
  BufferGeometry, CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, LatheGeometry, Mesh, MeshBasicMaterial,
  MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3, type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { bustGeometry, rollNeck } from './bust';
import { Cable } from './Cable';
import { createScreen } from './screen';
import { enamel, knit, label } from './textures';

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

const solid = (g: BufferGeometry, m: Material, parent: Object3D, at?: Vector3, casts = true) => {
  const mesh = new Mesh(g, m);
  mesh.castShadow = casts;
  mesh.receiveShadow = true;
  if (at) mesh.position.copy(at);
  parent.add(mesh);
  return mesh;
};

function materials() {
  const paint = enamel();
  const wool = knit();
  return {
    shell: new MeshPhysicalMaterial({ ...paint, color: '#d5cbb4', roughness: 0.62, bumpScale: 0.35, clearcoat: 0.22, clearcoatRoughness: 0.35 }),
    fascia: new MeshPhysicalMaterial({ roughnessMap: paint.roughnessMap, bumpMap: paint.bumpMap, bumpScale: 0.9, color: '#23272a', roughness: 0.75 }),
    wool: new MeshPhysicalMaterial({
      ...wool, color: '#8c3a22', bumpScale: 5, roughness: 0.95, vertexColors: true,
      sheen: 1, sheenRoughness: 0.55, sheenColor: new Color('#a8583c'),
    }),
    rib: new MeshPhysicalMaterial({
      ...wool, color: '#7f331d', bumpScale: 4, roughness: 0.95, side: DoubleSide,
      sheen: 1, sheenRoughness: 0.55, sheenColor: new Color('#a8583c'),
    }),
    steel: new MeshStandardMaterial({ color: '#d4d2cc', metalness: 1, roughness: 0.2 }),
    brushed: new MeshStandardMaterial({ color: '#a9a7a1', metalness: 1, roughness: 0.42 }),
    rubber: new MeshStandardMaterial({ color: '#121314', roughness: 0.72 }),
    leather: new MeshPhysicalMaterial({ color: '#4a2a1a', roughness: 0.55, bumpMap: paint.bumpMap, bumpScale: 2, clearcoat: 0.15 }),
    cord: new MeshPhysicalMaterial({ color: '#17181a', roughness: 0.38, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
    red: new MeshPhysicalMaterial({ color: '#c8401c', roughness: 0.45, clearcoat: 0.3 }),
    dark: new MeshBasicMaterial({ color: '#070808' }),
  };
}
type Mats = ReturnType<typeof materials>;

function roundedRect(w: number, h: number, r: number) {
  const s = new Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y).lineTo(x + w - r, y).absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r).absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h).absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r).absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}
const slab = (w: number, h: number, r: number, depth: number, bevel: number) =>
  new ExtrudeGeometry(roundedRect(w, h, r), { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 20 });

function decal(text: string[], w: number, h: number, ink: string, parent: Object3D, at: Vector3) {
  const m = new MeshBasicMaterial({ map: label(text, ink, 512, Math.round((512 * h) / w)), transparent: true, depthWrite: false, toneMapped: true });
  const mesh = new Mesh(new PlaneGeometry(w, h), m);
  mesh.position.copy(at);
  parent.add(mesh);
}

/** Ridged dial with a pointer line, facing +z. */
function knob(r: number, m: Mats, parent: Object3D, at: Vector3, turn: number) {
  const g = new Group();
  g.position.copy(at);
  g.rotation.z = turn;
  const skirt = solid(new CylinderGeometry(r * 1.12, r * 1.2, 0.022, 40), m.brushed, g, v(0, 0, 0.01));
  skirt.rotation.x = Math.PI / 2;
  const grip = new CylinderGeometry(r * 0.92, r, 0.085, 96, 1);
  const p = grip.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), rr = Math.hypot(p.getX(i), p.getZ(i));
    if (rr > r * 0.5) {
      const k = 1 - 0.055 * Math.abs(Math.sin(a * 12));
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
  }
  grip.computeVertexNormals();
  solid(grip, m.rubber, g, v(0, 0, 0.06)).rotation.x = Math.PI / 2;
  solid(new CylinderGeometry(r * 0.66, r * 0.66, 0.006, 40), m.steel, g, v(0, 0, 0.105)).rotation.x = Math.PI / 2;
  solid(new RoundedBoxGeometry(0.012, r * 0.55, 0.006, 2, 0.003), m.red, g, v(0, r * 0.38, 0.11), false);
  parent.add(g);
}

function buildHead(m: Mats) {
  const head = new Group();
  head.name = 'head';
  head.position.set(0, 0.42, 0.02);
  const box = new Group();
  box.position.set(0, 0.79, 0.1);
  head.add(box);

  // Case: one soft pressing that narrows towards the back.
  const w = 1.6, h = 1.36, d = 1.16;
  const shell = new RoundedBoxGeometry(w, h, d, 14, 0.27);
  const p = shell.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = Math.max(0, 0.18 - p.getZ(i)) / (d / 2 + 0.18);
    const k = 1 - 0.2 * t * t;
    p.setX(i, p.getX(i) * k);
    p.setY(i, p.getY(i) * k + 0.03 * t * t);
  }
  shell.computeVertexNormals();
  solid(shell, m.shell, box);
  // Seam where the two halves meet.
  const seamCurve = new CatmullRomCurve3(roundedRect(w + 0.002, h + 0.002, 0.27).getSpacedPoints(120).slice(0, -1).map((q) => v(q.x, q.y, 0.2)), true);
  solid(new TubeGeometry(seamCurve, 240, 0.0075, 6, true), m.rubber, box, undefined, false);

  // Front: a raised enamel lip around a dark crackle panel.
  const z = d / 2;
  const lip = roundedRect(1.44, 1.2, 0.2);
  lip.holes.push(roundedRect(1.33, 1.09, 0.155));
  solid(new ExtrudeGeometry(lip, { depth: 0.035, bevelSize: 0.014, bevelThickness: 0.014, bevelSegments: 5, curveSegments: 24 }), m.shell, box, v(0, 0, z - 0.02));
  solid(slab(1.32, 1.08, 0.15, 0.01, 0.006), m.fascia, box, v(0, 0, z - 0.012));

  // Porthole
  const cx = -0.135, cy = 0.02, R = 0.47;
  const ring = [[R + 0.055, 0], [R + 0.055, 0.03], [R + 0.044, 0.05], [R + 0.018, 0.058], [R + 0.002, 0.048], [R - 0.006, 0.02], [R - 0.006, 0]].map(([x, y]) => new Vector2(x, y));
  solid(new LatheGeometry(ring, 96), m.steel, box, v(cx, cy, z)).rotation.x = Math.PI / 2;
  solid(new TorusGeometry(R - 0.008, 0.014, 10, 80), m.rubber, box, v(cx, cy, z + 0.03));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.52;
    solid(new SphereGeometry(0.0105, 12, 8), m.brushed, box, v(cx + Math.cos(a) * (R + 0.033), cy + Math.sin(a) * (R + 0.033), z + 0.053), false);
  }
  const screen = createScreen();
  const glass = new CircleGeometry(R - 0.004, 72);
  const dome = new SphereGeometry(1, 64, 32, 0, Math.PI * 2, 0, Math.asin((R - 0.004) / 1.05));
  dome.scale(1.05, 1.05, 1.05);
  dome.translate(0, -1.05 * Math.cos(Math.asin((R - 0.004) / 1.05)), 0);
  dome.rotateX(Math.PI / 2);
  glass.dispose();
  const gp = dome.attributes.position;
  for (let i = 0; i < gp.count; i++) dome.attributes.uv.setXY(i, 0.5 + gp.getX(i) / R / 2, 0.5 + gp.getY(i) / R / 2);
  const face = solid(dome, screen.material, box, v(cx, cy, z + 0.022), false);
  face.name = 'screen';
  face.userData.screen = screen;

  // Controls
  const kx = 0.535;
  knob(0.074, m, box, v(kx, 0.33, z), 0.7);
  knob(0.074, m, box, v(kx, 0.07, z), -0.9);
  decal(['TONE'], 0.15, 0.036, '#cfc7b3', box, v(kx, 0.215, z + 0.0065));
  decal(['VOLUME'], 0.17, 0.036, '#cfc7b3', box, v(kx, -0.045, z + 0.0065));
  solid(new TorusGeometry(0.026, 0.006, 8, 28), m.steel, box, v(kx, -0.145, z + 0.006), false);
  const lamp = solid(new SphereGeometry(0.023, 20, 14), new MeshPhysicalMaterial({ color: '#5c1206', emissive: '#ff4a1c', emissiveIntensity: 0.4, clearcoat: 1, roughness: 0.2 }), box, v(kx, -0.145, z + 0.004), false);
  lamp.name = 'lamp';
  for (let i = 0; i < 5; i++) {
    solid(slab(0.17, 0.011, 0.0054, 0.001, 0.001), m.dark, box, v(kx, -0.23 - i * 0.034, z + 0.0045), false);
  }
  decal(['HOLLIS'], 0.17, 0.042, '#cfc7b3', box, v(-0.515, -0.492, z + 0.0065));
  for (const [x, y] of [[-0.6, 0.475], [0.6, 0.475], [-0.6, -0.42], [0.6, -0.475]]) {
    const s = solid(new CylinderGeometry(0.019, 0.019, 0.012, 20), m.brushed, box, v(x, y, z + 0.006), false);
    s.rotation.x = Math.PI / 2;
    solid(new RoundedBoxGeometry(0.03, 0.0045, 0.003, 1, 0.001), m.dark, box, v(x, y, z + 0.0125), false).rotation.z = x * 3 + y;
  }

  // Cooling slots on both flanks, and the bulge that holds the tube.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const slot = solid(new RoundedBoxGeometry(0.012, 0.44, 0.024, 3, 0.005), m.dark, box, v(side * (w / 2 - 0.0045), 0.06, 0.1 - i * 0.05), false);
      slot.position.x = side * (w / 2) * (1 - 0.2 * (Math.max(0, 0.18 - slot.position.z) / (d / 2 + 0.18)) ** 2) - side * 0.004;
      slot.rotation.y = side * 0.12 * (i / 8) * 2;
    }
  }
  const bulge = [[0.5, 0], [0.49, 0.1], [0.42, 0.22], [0.3, 0.27], [0, 0.28]].map(([x, y]) => new Vector2(x, y));
  solid(new LatheGeometry(bulge, 48), m.shell, box, v(0, 0.02, -d / 2 + 0.05)).rotation.x = -Math.PI / 2;

  // Leather carry handle on steel posts
  const strap = new CatmullRomCurve3([v(-0.4, 0, 0), v(-0.36, 0.085, 0), v(-0.18, 0.128, 0), v(0, 0.136, 0), v(0.18, 0.128, 0), v(0.36, 0.085, 0), v(0.4, 0, 0)]);
  const handle = new TubeGeometry(strap, 70, 0.034, 14);
  handle.scale(1, 1, 1.7);
  solid(handle, m.leather, box, v(0, h / 2 - 0.005, 0.04));
  for (const s of [-1, 1]) solid(new RoundedBoxGeometry(0.11, 0.05, 0.17, 4, 0.016), m.steel, box, v(s * 0.4, h / 2 + 0.008, 0.04));

  // Telescopic aerial, a little bent from years of doorways
  const aerial = new Group();
  aerial.name = 'aerial';
  aerial.position.set(0.52, h / 2 - 0.03, -0.24);
  aerial.rotation.set(-0.12, 0, -0.42);
  solid(new SphereGeometry(0.045, 24, 16), m.brushed, aerial);
  let y = 0;
  [[0.0165, 0.3], [0.0125, 0.27], [0.009, 0.25], [0.006, 0.22]].forEach(([r, l], i) => {
    const part = new Group();
    part.position.y = y;
    part.rotation.z = i > 1 ? 0.045 * (i - 1) : 0;
    solid(new CylinderGeometry(r, r, l, 14), m.steel, part, v(0, l / 2, 0));
    solid(new CylinderGeometry(r * 1.15, r * 1.15, 0.012, 14), m.brushed, part, v(0, l, 0), false);
    aerial.add(part);
    y += l;
  });
  solid(new SphereGeometry(0.017, 16, 12), m.red, aerial, v(-0.02, y + 0.008, 0));
  box.add(aerial);

  // Sockets under the case
  const plugs = [v(-0.5, -0.66, 0.34), v(0.46, -0.66, 0.36), v(0.58, -0.62, -0.05), v(-0.62, -0.6, -0.02)];
  for (const at of plugs) {
    solid(new CylinderGeometry(0.034, 0.038, 0.06, 20), m.steel, box, at);
    solid(new CylinderGeometry(0.024, 0.017, 0.1, 16), m.rubber, box, at.clone().add(v(0, -0.07, 0)));
  }

  // Rubber bellows that disappears into the collar
  const bellows: Vector2[] = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    bellows.push(new Vector2(0.3 + 0.05 * t + 0.02 * Math.cos(t * Math.PI * 10), -0.16 + t * 0.34));
  }
  solid(new LatheGeometry(bellows, 56), m.rubber, head);
  return { head, box, plugs };
}

/** Procedural Hollis, with the node names a finished GLB must use. */
export function buildStandIn(quality: number) {
  const m = materials();
  const root = new Group();
  const body = new Group();
  body.name = 'body';
  solid(bustGeometry(Math.round(190 * quality), Math.round(220 * quality)), m.wool, body);
  solid(rollNeck(Math.round(352 * Math.max(quality, 0.75))), m.rib, body);
  const { head, box, plugs } = buildHead(m);
  body.add(head);
  root.add(body);

  const down = v(0, -0.12, 0);
  const plug = (i: number) => ({ node: box as Object3D, at: plugs[i].clone().add(v(0, -0.12, 0)), out: down });
  const cables = [
    new Cable(plug(0), { node: body, at: v(-0.5, -0.5, 0.41), out: v(0, 0.12, 0.03) }, { length: 1.06, radius: 0.0135 }, m.cord),
    new Cable(plug(1), { node: body, at: v(0.4, -0.95, 0.66), out: v(0.01, 0.12, 0) }, { length: 1.5, radius: 0.0125, coil: { turns: 30, radius: 0.036 } }, m.red, 6),
    new Cable(plug(2), { node: body, at: v(0.56, -0.3, -0.22), out: v(0.06, 0.1, -0.02) }, { length: 1.2, radius: 0.0135 }, m.cord),
    new Cable(plug(3), { node: body, at: v(-0.62, -0.32, -0.15), out: v(-0.08, 0.1, 0) }, { length: 1.35, radius: 0.011 }, m.cord),
  ];
  for (const c of cables) root.add(c.mesh);
  // Clips that pin the two front leads to the jumper.
  for (const at of [v(-0.5, -0.52, 0.415), v(0.4, -0.97, 0.665)]) {
    const clip = solid(new RoundedBoxGeometry(0.05, 0.1, 0.035, 4, 0.01), m.steel, body, at);
    clip.rotation.x = -0.12;
  }
  root.userData.cables = cables;
  root.updateMatrixWorld(true);
  for (const c of cables) c.settle();
  return root;
}
