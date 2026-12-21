import { writeFile, rename, mkdir } from 'node:fs/promises';
import { generateGate } from './geometry/orcGate.js';

const dir = new URL('../src/orc/generated/', import.meta.url);
const name = 'gate.json';
const data = await generateGate();
await mkdir(dir, { recursive: true });
const json = JSON.stringify(data) + '\n';
await writeFile(new URL(name + '.tmp', dir), json);
await rename(new URL(name + '.tmp', dir), new URL(name, dir));
console.log('Orc gate:', data.reduce((n,p) => n + p.indices.length/3, 0), 'triangles,', json.length, 'bytes.');
