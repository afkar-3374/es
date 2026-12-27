// A double-clickable visitor preview for machines without a running server.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';
const html = readFileSync('dist/index.html', 'utf8');
const js = html.match(/src="(\/assets\/index-.*?\.js)"/)[1];
const css = html.match(/href="(\/assets\/index-.*?\.css)"/)[1];
const bundle = await build({
  entryPoints: ['dist' + js],
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
  define: { 'import.meta.url': 'location.href' },
});
const files = {};
for (const path of readdirSync('public', { recursive: true })) {
  if (/^(people|anims|tex)\//.test(path)) continue;
  if (!/\.(json|png|ttf|webp|bin|fbx)$/.test(path)) continue;
  const content = readFileSync('public/' + path);
  const compressed = gzipSync(content);
  files['/' + path] = compressed.length < content.length ? 'g' + compressed.toString('base64') : 'r' + content.toString('base64');
}
const boot = `const payload=${JSON.stringify(files)};
const assets={},nativeFetch=window.fetch.bind(window);
async function load(name){
 const blob=payload[name]
 const raw=Uint8Array.from(atob(blob.slice(1)),c=>c.charCodeAt(0))
 const file=new Blob([raw],{type:name.endsWith('.png')?'image/png':name.endsWith('.webp')?'image/webp':'application/octet-stream'})
 const src=blob[0]==='g'?await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).blob():file
 return assets[name]=URL.createObjectURL(src)
}
window.fetch=async(input,init)=>{
 const url=new URL(input.url||input,location.href)
 if(url.protocol==='file:'){
 const name=url.pathname;
 if(!payload[name])return new Response('',{status:404});
 return nativeFetch(assets[name]||await load(name),init)
 }
 return nativeFetch(input,init)
}
const desc=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
Object.defineProperty(HTMLImageElement.prototype,'src',{get:desc.get,set(value){desc.set.call(this,assets[value]||value)}})
await Promise.all(Object.keys(payload).filter(name=>!name.startsWith('/map/t/')).map(load));
document.getElementById('loading').remove();
`;
const style = readFileSync('dist' + css, 'utf8');
const code = bundle.outputFiles[0].text
  .replaceAll('"/fonts/Poppins-SemiBold.ttf"', 'assets["/fonts/Poppins-SemiBold.ttf"]')
  .replaceAll('"url(/map/overview.png)"', '"url("+assets["/map/overview.png"]+")"')
  .replaceAll(/<\/script/gi, '<\\/script');
writeFileSync(
  '../../ES Town Preview.html',
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ES Town · Visitor preview</title><style>' +
    style +
    '</style><div id="root"></div><p style="position:fixed;top:42%;width:100%;text-align:center;color:white" id="loading">Loading Kasaragod…</p><script type="module">' +
    boot +
    '\n' +
    code +
    '</script></html>',
);
