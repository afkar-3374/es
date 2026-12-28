import * as T from 'three';
import { Toys } from '../town/Toys';
import { towers } from './layout';
export const ink = '#191741',
  pink = '#ff54bd',
  mint = '#46faff',
  gold = '#ffd483',
  cream = '#fff2da',
  violet = '#926cff';
export const accents = [mint, pink, violet, gold];
export function mesh(b: Toys, lit = false) {
  return new T.Mesh(
    b.packed(),
    lit
      ? new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
      : new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
}
export function sign(label: string, x: number, y: number, z: number, w: number, h: number, color = cream) {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 136;
  const g = c.getContext('2d')!;
  g.fillStyle = ink;
  g.fillRect(0, 0, 768, 136);
  g.fillStyle = color;
  g.font = '900 90px system-ui';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, 384, 61, 726);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex }));
  m.position.set(x, y, z);
  return m;
}
// Build a continuous glass skin with vertical fins, setbacks and lit crowns.
export function skyline(scene: T.Scene, b: Toys, l: Toys) {
  const pos: number[] = [],
    uv: number[] = [],
    shade: number[] = [],
    index: number[] = [];
  for (const [x, z, h, r, k] of towers) {
    const accent = accents[k % 4],
      color = new T.Color(accent),
      sides = [20, 8, 12, 6][k % 4];
    const landmark = k === 5,
      levels = Math.ceil(h / 3),
      twist = k % 5 === 2 ? 0.68 : 0;
    const start = pos.length / 3;
    for (let j = 0; j <= levels; j++) {
      const f = j / levels,
        rad = r * (landmark ? 1 - 0.71 * f : k % 3 === 0 ? 1 - 0.39 * f * f : 1 - 0.18 * f);
      for (let i = 0; i <= sides; i++) {
        const a = (i * Math.PI * 2) / sides + twist * f + Math.PI / sides;
        const X = x + Math.sin(a) * rad,
          Z = z + Math.cos(a) * rad,
          Y = f * h;
        pos.push(X, Y, Z);
        uv.push((i / sides) * 32, Y / 2.65);
        shade.push(color.r, color.g, color.b);
        const n = pos.length / 3 - 1;
        if (j && i) index.push(n - sides - 2, n - sides - 1, n, n - sides - 2, n, n - 1);
        if (j && i % Math.ceil(sides / 4) === 0) {
          const old = (n - sides - 1) * 3;
          l.bar(accent, [pos[old], pos[old + 1], pos[old + 2]], [X, Y, Z], 0.135, 1, 4);
        }
        if (j === levels && i) l.bar(accent, [pos[3 * n - 3], Y, pos[3 * n - 1]], [X, Y, Z], 0.23);
      }
    }
    const cap = Math.min(
      r,
      Math.hypot(pos[(start + levels * (sides + 1)) * 3] - x, pos[(start + levels * (sides + 1)) * 3 + 2] - z),
    );
    b.drum(ink, x, h + 0.55, z, cap, 1.1, 0.76, sides);
    l.drum(accent, x, h + 1.3, z, cap * 0.79, 0.3, 1, sides);
    if (k % 2) {
      b.drum(ink, x, h + 3, z, cap * 0.57, 4, 0.46, 12);
      l.drum(accent, x, h + 7, z, 0.22, 10, 0.16, 8);
    }
    if (landmark) {
      for (const y of [52, 72]) {
        b.drum(ink, x, y, z, 6, 4, 1.95, 40);
        b.drum('#3a379a', x, y + 3, z, 11.7, 2, 0.8, 40);
        for (const dy of [2, 2.5, 4])
          l.drum(dy === 2 ? mint : pink, x, y + dy, z, dy === 4 ? 9.6 : 12, 0.25, 1, 40);
      }
      l.drum(mint, x, 95, z, 0.52, 19, 0.07, 12);
    }
    b.drum('#312d63', x, 2.5, z, 9, 5, 1, 12);
    l.drum(accent, x, 5, z, 9.1, 0.24, 1, 12);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('tint', new T.Float32BufferAttribute(shade, 3));
  g.setIndex(index);
  const m = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `attribute vec3 tint;varying vec3 v,c;varying vec2 t;
 void main(){c=tint;v=position;t=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 v,c;varying vec2 t;
 void main(){
 vec3 N=normalize(cross(dFdx(v),dFdy(v)));
 vec3 ray=reflect(normalize(v-cameraPosition),N);
 float y=clamp(ray.y*.8+.24,0.,1.);
 vec3 base=mix(vec3(.014,.015,.09),vec3(.27,.058,.34),y);
 base+=c*(.02+.12*pow(.5+.5*sin(ray.x*8.+ray.z*4.),3.));
 vec2 f=fract(t);
 float light=fract(sin(dot(floor(t),vec2(7.53,35.8))+floor(v.y/8.))*215.2);
 if(f.y<.12||f.x<.055)base*=.26;
 else if(f.y>.24&&f.y<.87&&f.x>.15&&f.x<.93&&light>.65)base=mix(base,light>.88?vec3(1.,.52,.21):c,.62);
 if(mod(t.y,5.)<.048)base=c;
 gl_FragColor=vec4(base,1.);
 #include <colorspace_fragment>
 }`,
  });
  scene.add(new T.Mesh(g, m));
}
