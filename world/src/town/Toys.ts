import * as T from 'three';
type Point = [number, number, number];
const block = new T.BoxGeometry(),
  gem = new T.IcosahedronGeometry(1, 0),
  ball = new T.IcosahedronGeometry(1, 1);
const rods = new Map<string, T.CylinderGeometry>();
const up = new T.Vector3(0, 1, 0);
const colour = new T.Color(),
  pos = new T.Vector3(),
  v = new T.Vector3(),
  q = new T.Quaternion(),
  scale = new T.Vector3(),
  mat = new T.Matrix4();
const cylinder = (top: number, sides: number) => {
  const key = top + '-' + sides;
  if (!rods.has(key)) rods.set(key, new T.CylinderGeometry(top, 1, 1, sides));
  return rods.get(key)!;
};
// Bake a whole diorama into one draw call. Facet normals give each surface a crisp edge in the sunshine.
export class Toys {
  private points: number[] = [];
  private colours: number[] = [];
  private put(shape: T.BufferGeometry, tint: string, x: number, y: number, z: number, w: number, h: number, d: number, rotation?: T.Quaternion) {
    mat.compose(pos.set(x, y, z), rotation ?? q.identity(), scale.set(w, h, d));
    colour.set(tint);
    const a = shape.attributes.position,
      index = shape.index,
      n = index ? index.count : a.count;
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(a, index ? index.getX(i) : i).applyMatrix4(mat);
      this.points.push(v.x, v.y, v.z);
      this.colours.push(colour.r, colour.g, colour.b);
    }
  }
  box(c: string, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0, tilt = 0, roll = 0) {
    this.put(block, c, x, y, z, w, h, d, q.setFromEuler(new T.Euler(tilt, yaw, roll, 'YXZ')));
  }
  puff(c: string, x: number, y: number, z: number, w: number, h = w, d = w, smooth = false) {
    this.put(smooth ? ball : gem, c, x, y, z, w, h, d);
  }
  drum(c: string, x: number, y: number, z: number, r: number, h: number, top = 1, sides = 16) {
    this.put(cylinder(top, sides), c, x, y, z, r, h, r);
  }
  bar(c: string, a: Point, b: Point, r: number, top = 1, sides = 6) {
    const dir = new T.Vector3(...b).sub(new T.Vector3(...a)),
      length = dir.length();
    this.put(
      cylinder(top, sides),
      c,
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      r,
      length,
      r,
      q.setFromUnitVectors(up, dir.normalize()),
    );
  }
  quad(c:string,a:Point,b:Point,d:Point,e:Point){
    colour.set(c);
    for(const p of [a,b,d,a,d,e]){
      this.points.push(...p);
      this.colours.push(colour.r,colour.g,colour.b);
    }
  }
  // Keep positions exact for shared road seams. Quantize static normals and
  // linear RGB after baking lamps, saving 18 bytes per vertex.
  packed(lamps?:Record<string,number>){
    const g=this.bake(lamps);
    const rgb=Uint8Array.from(g.attributes.color.array,x=>Math.round(Math.min(1,x)*255));
    const normals=Int8Array.from(g.attributes.normal.array,x=>Math.round(x*127));
    g.setAttribute('color',new T.BufferAttribute(rgb,3,true));
    g.setAttribute('normal',new T.BufferAttribute(normals,3,true));
    g.computeBoundingSphere();
    this.points=[];this.colours=[];
    return g;
  }
  // Permanent scenery can release its construction arrays once uploaded.
  finish() {
    const result = this.bake();
    this.points = [];
    this.colours = [];
    return result;
  }
  bake(lights?: Record<string, number>) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(this.points, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colours, 3));
    if (lights) {
      const lamps = new Float32Array(this.colours.length / 3);
      const palette = Object.entries(lights).map(([hex, power]) => ({ tint: new T.Color(hex), power }));
      for (let i = 0; i < lamps.length; i++) {
        colour.fromArray(this.colours, i * 3);
        for (const { tint, power } of palette) if (colour.equals(tint)) lamps[i] = power;
      }
      geo.setAttribute('lamp', new T.BufferAttribute(lamps, 1));
    }
    geo.computeVertexNormals();
    return geo;
  }
}
