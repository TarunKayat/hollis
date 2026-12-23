import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';

/** Every surface is painted at load time, so no image files are needed. */
const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export function noise(x: number, y: number, wrap = 1e6) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const h = (a: number, b: number) => hash(((a % wrap) + wrap) % wrap, ((b % wrap) + wrap) % wrap);
  const top = h(xi, yi) + (h(xi + 1, yi) - h(xi, yi)) * u;
  return top + (h(xi, yi + 1) + (h(xi + 1, yi + 1) - h(xi, yi + 1)) * u - top) * v;
}
function paint(size: number, pixel: (u: number, v: number) => [number, number, number], color: boolean): Texture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const [r, g, b] = pixel((i % size) / size, Math.floor(i / size) / size);
    img.data.set([r, g, b, 255], i * 4);
  }
  ctx.putImageData(img, 0, 0);
  return finish(c, color);
}
function finish(c: HTMLCanvasElement, color: boolean) {
  const t = new CanvasTexture(c);
  if (color) t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Stocking stitch: interlocking V loops, 16 across, with stray fibres. */
export function knit() {
  const n = 16;
  const height = (u: number, v: number) => {
    const x = (u * n) % 1;
    const side = Math.abs(x - 0.5) * 2;
    const y = (((v * n * 1.25 - side * 0.62) % 1) + 1) % 1;
    const strand = Math.pow(Math.sin(Math.PI * y), 0.6) * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, side * 0.92 + 0.04))), 0.5);
    const ply = 0.5 + 0.5 * Math.sin((y * 3 + side * 5) * Math.PI * 2);
    return strand * (0.86 + 0.14 * ply);
  };
  return {
    bumpMap: paint(1024, (u, v) => {
      const h = 30 + 200 * height(u, v) + 24 * hash(u * 1024, v * 1024);
      return [h, h, h];
    }, false),
    map: paint(1024, (u, v) => {
      const h = 0.62 + 0.38 * height(u, v);
      const heather = 0.9 + 0.2 * noise(u * 128, v * 40, 128);
      const k = 255 * Math.min(1, h * heather);
      return [k, k, k];
    }, true),
  };
}

/** Sprayed enamel: orange peel, handling marks and a few fine scratches. */
export function enamel() {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(
    paint(size, (u, v) => {
      const smear = noise(u * 5, v * 5, 5) * 0.55 + noise(u * 19, v * 19, 19) * 0.3 + noise(u * 90, v * 90, 90) * 0.15;
      const k = 105 + smear * 95;
      return [k, k, k];
    }, false).image as HTMLCanvasElement, 0, 0,
  );
  for (let i = 0; i < 150; i++) {
    const x = hash(i, 1) * size, y = hash(i, 2) * size, a = hash(i, 3) * 6.3, l = 8 + hash(i, 4) * 90;
    ctx.strokeStyle = `rgba(235,235,235,${0.1 + hash(i, 5) * 0.35})`;
    ctx.lineWidth = 0.6 + hash(i, 6);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
  return {
    roughnessMap: finish(c, false),
    bumpMap: paint(512, (u, v) => {
      const k = 128 + 60 * (noise(u * 128, v * 128, 128) - 0.5) + 26 * (hash(u * 512, v * 512) - 0.5);
      return [k, k, k];
    }, false),
    map: paint(512, (u, v) => {
      // Sun-yellowed in patches, as old enamel is.
      const age = noise(u * 4, v * 4, 4) * 0.7 + noise(u * 23, v * 23, 23) * 0.3;
      return [250 - age * 14, 247 - age * 22, 240 - age * 40];
    }, true),
  };
}

/** Silk-screened lettering, drawn once per label. */
export function label(lines: string[], ink: string, width = 512, height = 128) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = ink;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  const size = Math.min(height / lines.length / 1.15, 84);
  ctx.font = `600 ${size}px "Schibsted Grotesk Variable", Helvetica, sans-serif`;
  lines.forEach((t, i) => ctx.fillText(t, width / 2, (height * (i + 0.5)) / lines.length));
  return finish(c, true);
}
