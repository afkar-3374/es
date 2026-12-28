import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { model } from './animalModels';
import { Toys } from './Toys';
import type { Kind } from './wildlifeData';

// Parts are authored about their own pivots. A single rigid weight per vertex
// lets the renderer draw the animated animal with one material and skeleton.
export function animalRig(kind: Kind, seed: number) {
  const rig = model(kind, seed),
    bones: T.Bone[] = [],
    parts: T.BufferGeometry[] = [];
  function part(source: T.BufferGeometry, x = 0, y = 0, z = 0, mirror = false) {
    const bone = new T.Bone(),
      geo = source.clone(),
      count = geo.attributes.position.count;
    if (mirror) {
      // Reverse the winding as well as the X coordinates for the opposite wing.
      for (const [key, a] of Object.entries(geo.attributes)) {
        for (let i = 0; i < count; i += 3) {
          const p = i * 3;
          for (let j = 0; j < 3; j++) {
            const temp = a.array[p + j];
            a.array[p + j] = a.array[p + 6 + j];
            a.array[p + 6 + j] = temp;
            if (key !== 'color') a.array[p + j * 3] *= -1;
          }
        }
      }
    }
    const ids = new Uint8Array(count * 4),
      weights = new Uint8Array(count * 4);
    for (let v = 0; v < count; v++) {
      ids[v * 4] = bones.length;
      weights[v * 4] = 255;
    }
    geo.setAttribute('skinIndex', new T.BufferAttribute(ids, 4));
    geo.setAttribute('skinWeight', new T.BufferAttribute(weights, 4, true));
    bone.position.set(x, y, z);
    bones.push(bone);
    parts.push(geo);
    return bone;
  }
  part(rig.body);
  const feet: T.Bone[] = [],
    wings: T.Bone[] = [];
  let head = new T.Bone(),
    tail = new T.Bone(),
    neck = new T.Bone();
  if (rig.type === 'walker') {
    head = part(rig.head, 0, rig.y + rig.lift, rig.neck);
    tail = part(rig.tail, 0, rig.y, -rig.length * 0.85);
    const bridge = new Toys();
    bridge.drum(rig.coat, 0, 0.5, 0, rig.w * 0.72, 1, 0.75, 8);
    neck = part(bridge.packed(), 0, rig.y, rig.length * 0.53);
    for (const s of [-1, 1])
      for (const end of [-1, 1]) feet.push(part(rig.foot, s * rig.w * 0.56, rig.hip, end * rig.length * 0.54));
  } else if (rig.type === 'bird') {
    head = part(rig.head, 0, 0.128, 0.225);
    for (const s of [-1, 1]) wings.push(part(rig.wing, s * 0.087, 0, 0, s < 0));
    for(const side of [-1,1]) feet.push(part(rig.leg,side*.065,-.081,0));
  } else if (kind === 'turtle') {
    for (const s of [-1, 1]) wings.push(part(rig.tail, s * 0.36, 0, 0.27, s < 0));
  } else tail = part(rig.tail, 0, 0, -0.54);
  const geo = mergeGeometries(parts)!;
  const mesh = new T.SkinnedMesh(geo, new T.MeshLambertMaterial({ vertexColors: true }));
  mesh.add(...bones);
  const skeleton = new T.Skeleton(
    bones,
    bones.map(() => new T.Matrix4()),
  );
  mesh.bind(skeleton, new T.Matrix4());
  // Conservative bounds cover the full range of the wings, trunk and legs.
  mesh.boundingSphere = new T.Sphere(
    new T.Vector3(0, rig.type === 'walker' ? rig.y : 0, 0),
    rig.type === 'walker' ? 3 : 1.75,
  );
  mesh.castShadow = rig.type === 'walker';
  return {
    rig,
    mesh,
    head,
    tail,
    neck,
    feet,
    wings,
    dispose() {
      mesh.material.dispose();
      skeleton.dispose();
      geo.dispose();
    },
  };
}
