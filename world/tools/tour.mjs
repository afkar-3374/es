import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
const bundle = await build({
  stdin: {
    contents:
      "export {roadside} from './src/town/arrival.ts';export {findRoute} from './src/world/cab.ts'; export {isWater,loadMeta,loadTile,tileKey} from './src/world/map'",
    resolveDir: process.cwd(),
  },
  resolveExtensions: ['.ts', '.tsx', '.js', '.json'],
  format: 'cjs',
  platform: 'node',
  bundle: true,
  write: false,
  define: { 'import.meta.env.BASE_URL': '"/"' },
});
const mod = {};
new Function('module', bundle.outputFiles[0].text)(mod);
global.fetch = async (url) => new Response(readFileSync('public' + url));
const { roadside, loadTile, isWater, loadMeta, findRoute, tileKey } = mod.exports;
const meta = await loadMeta();
import { writeFileSync } from 'node:fs';
const themes = [
  ['Town', 'Chaya'],
  ['Heritage', 'Photo walk'],
  ['Outdoors', 'Volleyball'],
  ['Town', 'Circuit puzzle'],
  ['Town', 'Football'],
  ['Town', 'Market'],
  ['Heritage', 'Photo walk'],
  ['Heritage', 'Photo walk'],
  ['Heritage', 'Photo walk'],
  ['Heritage', 'Photo walk'],
  ['Town', 'Circuit puzzle'],
  ['Town', 'Photo walk'],
  ['Town', 'Events'],
  ['Town', 'Cricket'],
  ['Town', 'Chaya'],
  ['Town', 'Football'],
  ['Town', 'Cricket'],
  ['Town', 'Circuit puzzle'],
  ['Town', 'Chaya'],
  ['Heritage', 'Photo walk'],
  ['Heritage', 'Photo walk'],
  ['Outdoors', 'Fishing'],
  ['Outdoors', 'Photo walk'],
];
// A dry, walkable road approach per site, with the camera pointed at the original map pin.
const tour = [];
for (const [i, d] of meta.destinations.entries()) {
  const [theme, activity] = themes[i];
  const stop = i ? await roadside(d.x, d.z) : { x: 0, z: 16.4, yaw: 0 };
  if (!stop) throw Error('No safe approach to ' + d.n);
  const { x, z, yaw } = stop;
  if (!(await loadTile(tileKey(x, z))) || isWater(x, z)) throw Error('Invalid tile for ' + d.n);
  if (i && !(await findRoute(0, 16.4, x, z))?.total) throw Error('No road from Mogral to ' + d.n);
  tour.push({ id: i, name: i ? d.n : 'Mogral · Electrosparkzz', icon: d.e, theme, activity, x, z, pinX: d.x, pinZ: d.z, yaw });
}
if (process.argv.includes('--places')) {
  const missing = [];
  for (const p of meta.places) if (!(await roadside(p.x, p.z))) missing.push(p.n);
  console.log('Tested ' + meta.places.length + ' localities. Unreachable', missing);
  if (missing.length) process.exitCode = 1;
}
const data = JSON.stringify(tour, null, 2) + '\n';
if (process.argv.includes('--check')) {
  if (data !== readFileSync('src/town/stops.json', 'utf8')) throw Error('Stops are out of date');
} else writeFileSync('src/town/stops.json', data);
console.log(tour.length + ' verified stops, ' + (tour.length - 1) + ' road routes from Mogral');
