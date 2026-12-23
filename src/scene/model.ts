import { Mesh, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createScreen } from './screen';
import { buildStandIn } from './standin';

export const NODES = ['body', 'head', 'screen', 'aerial'] as const;
export type NodeName = (typeof NODES)[number];

const url = () => `${import.meta.env.BASE_URL}hollis.glb`;

/** Dev servers answer missing files with index.html, so check the bytes too. */
async function fetchModel(): Promise<ArrayBuffer | null> {
  try {
    const head = await fetch(url(), { method: 'HEAD' });
    if (!head.ok || head.headers.get('content-type')?.includes('text/html')) return null;
    const data = await (await fetch(url())).arrayBuffer();
    return data.byteLength > 20 && new TextDecoder().decode(data.slice(0, 4)) === 'glTF' ? data : null;
  } catch {
    return null;
  }
}

async function parse(data: ArrayBuffer) {
  const [{ DRACOLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/examples/jsm/loaders/DRACOLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
  ]);
  const draco = new DRACOLoader().setDecoderPath(`${import.meta.env.BASE_URL}draco/`);
  const gltf = await new GLTFLoader().setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder).parseAsync(data, '');
  draco.dispose();
  return gltf.scene as Object3D;
}

/** The finished model if it is there and complete, otherwise the stand-in. */
export async function loadHollis(quality: number): Promise<{ root: Object3D; source: 'glb' | 'standin' }> {
  const data = await fetchModel();
  if (data) {
    try {
      const root = await parse(data);
      const missing = NODES.filter((n) => !root.getObjectByName(n));
      if (missing.length) throw new Error(`hollis.glb is missing: ${missing.join(', ')}`);
      root.traverse((o) => {
        if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
      });
      // The face is drawn live, so the model only supplies the glass.
      const screen = createScreen();
      const glass = root.getObjectByName('screen')!;
      glass.userData.screen = screen;
      glass.traverse((o) => {
        if (o instanceof Mesh) o.material = screen.material;
      });
      return { root, source: 'glb' };
    } catch (error) {
      console.error('Using the stand-in instead of hollis.glb.', error);
    }
  }
  return { root: buildStandIn(quality), source: 'standin' };
}
