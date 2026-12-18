// Run with node terrain/build.mjs. Only the two generated files are deployed.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { getCalendar } from './calendar.mjs';
import { createRange } from './mesh.mjs';

const read = (name) => readFile(new URL(name, import.meta.url), 'utf8');
const [records, template, mesh, controls] = await Promise.all([
  getCalendar(),
  read('page.html'),
  read('mesh.mjs'),
  read('controls.js'),
]);
const graph = createRange(records);
const { svg } = graph.render({ animated: true });
const html = template
  .replace('CALENDAR_DATA', () => JSON.stringify(records))
  .replace('/* MESH_MODULE */', () => mesh)
  .replace('/* INTERACTION */', () => controls);

if (
  /NaN|Infinity|undefined|<script/i.test(svg) ||
  !html.includes('function createRange(') ||
  !html.includes('getContext(') ||
  !html.includes(records[0].date)
) {
  throw new Error('Invalid contribution terrain build');
}
const output = new URL('../dist/', import.meta.url);
await mkdir(output, { recursive: true });
await Promise.all([
  writeFile(new URL('index.html', output), html),
  writeFile(new URL('contributions.svg', output), svg),
]);
console.log(
  records[0].date +
    ' to ' +
    records.at(-1).date +
    ': ' +
    graph.sum +
    ' contributions. Peak ' +
    graph.max +
    ' on ' +
    graph.label(graph.high),
);
