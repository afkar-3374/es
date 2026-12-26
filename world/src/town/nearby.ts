import { BufferAttribute, DynamicDrawUsage, type BufferGeometry } from 'three';

// Keep the baked vertices and normals intact. Group triangle indices once and
// upload only nearby ranges when crossing a cell, retaining one draw per material.
export function nearby(geo: BufferGeometry, radius: number) {
  const p = geo.getAttribute('position'),
    original = geo.index?.array;
  const count = original?.length ?? p.count;
  const grid = new Map<number, { x: number; z: number; indices: number[]; reach: number }>();
  for (let i = 0; i < count; i += 3) {
    const a = original?.[i] ?? i,
      b = original?.[i + 1] ?? i + 1,
      c = original?.[i + 2] ?? i + 2;
    const ax = p.getX(a),
      bx = p.getX(b),
      cx = p.getX(c);
    const az = p.getZ(a),
      bz = p.getZ(b),
      cz = p.getZ(c);
    const x = Math.round((ax + bx + cx) / 384) * 128,
      z = Math.round((az + bz + cz) / 384) * 128;
    const key = x * 16384 + z;
    let cell = grid.get(key);
    if (!cell) grid.set(key, (cell = { x, z, indices: [], reach: 0 }));
    cell.indices.push(a, b, c);
    cell.reach = Math.max(
      cell.reach,
      Math.abs(ax - x),
      Math.abs(bx - x),
      Math.abs(cx - x),
      Math.abs(az - z),
      Math.abs(bz - z),
      Math.abs(cz - z),
    );
  }
  const ArrayType = p.count >= 65535 ? Uint32Array : Uint16Array;
  const cells = Array.from(grid.values(), (v) => ({ ...v, indices: new ArrayType(v.indices) }));
  const buffer = new BufferAttribute(new ArrayType(count), 1).setUsage(DynamicDrawUsage);
  geo.setIndex(buffer);
  let lastX = Infinity,
    lastZ = Infinity;
  return function update(x: number, z: number) {
    if (Math.max(Math.abs(x - lastX), Math.abs(z - lastZ)) < 48) return;
    lastX = x;
    lastZ = z;
    let end = 0;
    for (const cell of cells) {
      // Include long triangles crossing cell boundaries, e.g. the open sea.
      if (Math.max(Math.abs(cell.x - x), Math.abs(cell.z - z)) > radius + 48 + cell.reach) continue;
      buffer.array.set(cell.indices, end);
      end += cell.indices.length;
    }
    geo.setDrawRange(0, end);
    buffer.clearUpdateRanges();
    if (end) buffer.addUpdateRange(0, end);
    buffer.needsUpdate = true;
  };
}
