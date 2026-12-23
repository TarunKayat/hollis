// Checks a GLB against what the site expects: node names and file size.
// Usage: npm run check:model [path]   (default: public/hollis.glb)
import { readFileSync } from 'node:fs';

const path = process.argv[2] ?? 'public/hollis.glb';
const NODES = ['body', 'head', 'screen', 'aerial'];
const LIMIT = 5 * 1024 * 1024;

let data;
try {
  data = readFileSync(path);
} catch {
  console.log(`No model at ${path}. The site will use the procedural stand-in.`);
  process.exit(0);
}
const problems = [];
if (data.toString('ascii', 0, 4) !== 'glTF') {
  console.error('This is not a binary glTF file.');
  process.exit(1);
}
const json = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)));
const names = new Set((json.nodes ?? []).map((n) => n.name));
const missing = NODES.filter((n) => !names.has(n));
if (missing.length) problems.push(`Missing nodes: ${missing.join(', ')}`);
if (data.length >= LIMIT) problems.push(`File is ${(data.length / 1048576).toFixed(2)} MB; the limit is 5 MB.`);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`OK: ${(data.length / 1048576).toFixed(2)} MB, all ${NODES.length} nodes present.`);
