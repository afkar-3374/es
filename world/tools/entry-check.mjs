// Render the entry form and exercise the real spawn logic without a browser.
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { renderToString } from 'react-dom/server';
import { createElement } from 'react';
import {centralWalk,centralGate,nearestStreet} from '../src/town/island.ts';
import sites from '../src/town/island.json' with {type:'json'};
const mod = {};
const bundle = await build({
  stdin: {
    contents:
      "export {Intro} from './src/ui/Intro'; export {startAt,preferred} from './src/town/StartPicker';export {town,ready} from './src/town/client';export {world} from './src/world/state';export {loadMeta} from './src/world/map'",
    resolveDir: process.cwd(),
  },
  jsx: 'automatic',
  resolveExtensions: ['.ts', '.tsx', '.js', '.json'],
  packages: 'external',
  format: 'cjs',
  platform: 'node',
  bundle: true,
  write: false,
  define: { 'import.meta.env': JSON.stringify({ BASE_URL: '/' }) },
});
global.location = { search: '', hash: '', href: 'file:///tmp/test' };
global.window = global;
global.addEventListener = () => {};
global.document = { addEventListener: () => {} };
global.matchMedia = () => ({ matches: false });
global.localStorage = {
  setItem() {},
  getItem() {
    return null;
  },
};
global.fetch = async (url) => (url.startsWith('/api/') ? new Response('', { status: 404 }) : new Response(readFileSync('public' + url)));
new Function('module', 'require', bundle.outputFiles[0].text)(mod, createRequire(process.cwd() + '/package.json'));
const { Intro, town, world, startAt, preferred, ready, loadMeta } = mod.exports;
await ready;
await loadMeta();
const render = () => renderToString(createElement(Intro, { c: { weather: { emoji: 'sun' }, clock: '6' }, ready: true, onEnter() {} }));
const markup = render();
await startAt('aurora');
if (!markup.includes('Aurora Quay') || world.dismountAt.x !== 1476 || world.dismountAt.z !== 1764) throw Error('Missing Aurora Quay start');
await startAt('fair');
if (world.dismountAt.x !== -1530 || world.dismountAt.z !== 235.5 || world.arrivalYaw !== 2.02) throw Error('Missing wheel gate');
if (!markup.includes('Sparkzz') || !markup.includes('Thunder Fort') || preferred(town())!=='central') throw Error('Missing Zity entry');
if(nearestStreet(centralWalk).distance<9 || Math.hypot(centralWalk.x-centralGate.x,centralWalk.z-centralGate.z)>=8)
 throw Error('Central arrival needs a safe, walkable station entrance');
for(const site of sites){
 const id=site.id;
 const {x,z}=id==='central'?centralWalk:site;
 await startAt(id);
 if(world.dismountAt.x!==x||world.dismountAt.z!==z||!world.dismountAt?.toArray().every(Number.isFinite)) throw Error('Invalid stop '+id);
}
const data = town();
Object.assign(data, {
  id: 'es000001',
  me: { id: 'es000001', name: 'Test', look: 1, start: 'home:1' },
  homes: [{ key: true, entry: true, plot: 1, title: 'Kadal', owner: 'es000001' }],
});
if (!render().includes('Wake up at home') || preferred(data) !== 'home:1') throw Error('Missing key');
global.fetch = async (url, { body }) => {
  if (url !== '/api/enter' || JSON.parse(body).plot !== 1) throw Error('Incorrect room');
  return Response.json({ ok: true });
};
await startAt('home:1');
if (world.dismountAt.y < 1600) throw Error('Home start failed');
data.homes[0].key = false;
if (preferred(data) !== 'central') throw Error('Revoked key');
console.log('Entry markup and spawn flow checked');
