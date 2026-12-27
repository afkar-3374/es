// Sample vacant, gently sloping patches alongside real streets. Keep player
// addresses fictional and never attach owners to mapped building footprints.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const meta = JSON.parse(readFileSync('public/map/meta.json'));
const places = [
  ['Mogral', 0, 0],
  ['Kumbla', 3611, -425],
  ['Uppala', 14216, -2485],
  ['Kasaragod', -7384, 2109],
  ['Bekal', -20991, 5173],
  ['Kanhangad', -31114, 9247],
  ['Manjeshwar', 18347, -3784],
  ['Nileshwar', -37198, 11551],
  ['Mogral Puthur', -1491, 1386],
  ['Periye', -21735, 10468],
  ['Ranipuram', -25104, 40149],
  ['Valiyaparamba', -49657, 10660],
];
const all = [];
for (const [place, X, Z] of places) {
  const candidates = [];
  for (let i = Math.floor(X / 1000) - 2; i <= Math.floor(X / 1000) + 2; i++)
    for (let j = Math.floor(Z / 1000) - 2; j <= Math.floor(Z / 1000) + 2; j++) {
      const path = 'public/map/t/' + i + '_' + j + '.json';
      if (!existsSync(path)) continue;
      const t = JSON.parse(readFileSync(path));
      if (t.w === 1) continue;
      const bits = Buffer.from(t.w || '', 'base64'),
        grid = Buffer.from(t.g || '', 'base64');
      const height = (x, z) =>
        grid.length ? grid.readInt16LE(2 * (Math.round(x / meta.hstep) + meta.hn * Math.round(z / meta.hstep))) / 10 : 0;
      // rasterise roads and collision envelopes onto 24 m parcels
      const blocked = new Set(),
        near = new Set();
      function paint(x, z, r, set) {
        for (let a = Math.floor((x - r) / 24); a <= Math.ceil((x + r) / 24); a++)
          for (let b = Math.floor((z - r) / 24); b <= Math.ceil((z + r) / 24); b++)
            if (Math.hypot(a * 24 - x, b * 24 - z) < r) set.add(a + 100 * b);
      }
      for (const [x, z, w, h] of t.o) paint(x / 10, z / 10, 14 + Math.hypot(w, h) / 10, blocked);
      for (const r of t.b)
        for (let k = 5; k < r.length; k += 2) {
          let dx = r[k] - r[k - 2],
            dz = r[k + 1] - r[k - 1],
            n = Math.ceil(Math.hypot(dx, dz) / 60) || 1;
          for (let a = 0; a <= n; a++) {
            const x = (r[k - 2] + (dx * a) / n) / 10,
              z = (r[k - 1] + (dz * a) / n) / 10;
            paint(x, z, 15 + r[1] / 2, blocked);
            if (r[0] < 6) paint(x, z, 60, near);
          }
        }
      for (let a = 1; a <= 40; a++)
        next: for (let b = 1; b <= 40; b++) {
          if (blocked.has(a + 100 * b) || !near.has(a + 100 * b)) continue;
          const x = a * 24,
            z = b * 24,
            wx = x + i * 1000,
            wz = z + j * 1000;
          if (Math.abs(wx) < 300 && Math.abs(wz) < 80) continue;
          const alt = [];
          for (let u = -15; u <= 15; u += 5)
            for (let v = -15; v <= 15; v += 5) {
              const k = Math.floor((x + u) / 5) + 200 * Math.floor((z + v) / 5);
              if (bits[k >> 3] & (1 << (k & 7))) continue next;
              alt.push(height(x + u, z + v));
            }
          if (Math.max(...alt) - Math.min(...alt) > 1.2) continue;
          candidates.push({ place, x: wx, z: wz, d: Math.hypot(wx - X, wz - Z) });
        }
    }
  let number = 0;
  for (const { place, x, z } of candidates.sort((a, b) => a.d - b.d)) {
    if (all.some((p) => Math.hypot(x - p.x, z - p.z) < 23)) continue;
    all.push({ id: all.length + 1, place, x, z, number: ++number, shop: number % 11 === 0 });
    if (number >= 121) break;
  }
  console.log(place, number);
}
writeFileSync('src/town/plots.json', JSON.stringify(all, null, 0).replaceAll('},{', '},\n{') + '\n');
