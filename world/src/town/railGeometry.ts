import { railPiers } from './island';
import { Toys } from './Toys';
import { loopOffset, type Track } from './rail.mjs';

// Local X follows the line, Z is across the track and Y=0 is the rail head.
export const floorHeight = 0.27,
  gaugeHalf = 0.84,
  endRun = 13,
  platformEdge = 1.74;
const ink = '#14273c',
  mint = '#72fff2',
  amber = '#ffcb78';
export function permanentWay(t: Track) {
  const b = new Toys(),
    n = t.length / 2,
    len = t.length + endRun * 2;
  b.box('#253342', n, -0.36, 0, len, 0.24, 4.16);
  for (let x = -12; x < t.length + 12.5; x += 1.25) b.box('#5b6c7a', x, -0.195, 0, 0.22, 0.09, 2.72);
  for (const s of [-1, 1]) {
    const z = s * gaugeHalf;
    b.box('#344150', n, -0.13, z, len, 0.045, 0.2);
    b.box('#596f83', n, -0.078, z, len, 0.08, 0.062);
    b.box('#b2c9d5', n, -0.02, z, len, 0.04, 0.112);
    b.box('#14222f', n, -0.16, s * 1.47, len, 0.16, 0.14);
    for (const [x, dir] of [
      [-10.5, 1],
      [t.length + 10.5, -1],
    ]) {
      b.box(ink, x, 0.34, z, 0.33, 0.83, 0.29);
      b.bar('#73899a', [x, 0.69, z], [x - dir * 1.45, -0.07, z], 0.11);
      b.box('#ec654a', x, 0.72, z, 0.34, 0.22, 1.26);
      b.box('#fff4c4', x + dir * 0.18, 0.72, z, 0.035, 0.12, 0.47);
    }
  }
  passingTrack(b, t);
  return b.packed();
}
// The second car follows this same smooth centreline. Keep both points
// outside the platform decks, even on the shortest link.
export function passingTrack(b: Toys, t: Track) {
  const mid = t.length / 2;
  for (let d = -80; d < 80; d += 2) {
    const a = loopOffset(d),
      z = loopOffset(d + 2);
    const yaw = Math.atan2(a - z, 2),
      len = Math.hypot(2, z - a);
    const x = mid + d + 1,
      v = (a + z) / 2;
    if (v < -0.04) {
      b.box('#293948', x, -0.374, v - 1.03, 2.04, 0.23, 2.08);
      b.box('#5b6c7a', x, -0.206, v, 0.22, 0.075, 2.72, yaw);
      for (const sign of [-1, 1]) {
        const dx = sign * gaugeHalf * Math.sin(yaw),
          dz = sign * gaugeHalf * Math.cos(yaw);
        b.box('#596f83', x + dx, -0.079, v + dz, len + 0.055, 0.09, 0.07, yaw);
        b.box('#bdd2dc', x + dx, -0.022, v + dz, len + 0.055, 0.043, 0.11, yaw);
      }
    }
  }
}
// Piers stay outside the road. The deck, station bearings and access tower
// are built in the same coordinates as the train and track.
export function viaduct(t: Track) {
  const b = new Toys(),
    mid = t.length / 2;
  b.box('#8297ab', mid, -0.81, 0, t.length + 28, 0.7, 4.68);
  for (const s of [-1, 1]) {
    const side = s * 2.23;
    b.box(ink, mid, -0.86, side, t.length + 28, 0.43, 0.32);
    b.box(mint, mid, -0.63, side, t.length + 28, 0.07, 0.33);
    const len = s === 1 ? t.length - 28 : t.length + 28;
    const guard = (x: number, z: number, w: number, yaw = 0) => {
      b.box('#3d586c', x, -0.15, z, w, 0.65, 0.23, yaw);
      b.box('#bbd4de', x, 0.19, z, w, 0.075, 0.27, yaw);
    };
    if (s === 1) guard(mid, side, len);
    else {
      const end = mid - 80 + 14;
      guard(end / 2 - 14, side, end);
      guard(t.length + 14 - end / 2, side, end);
      for (let d = -80; d < 80; d += 4) {
        const v = loopOffset(d + 2);
        const a = loopOffset(d),
          z = loopOffset(d + 4);
        guard(mid + d + 2, side + (a + z) / 2, Math.hypot(4, z - a) + 0.02, Math.atan2(a - z, 4));
        b.box('#8297ab', mid + d + 2, -0.825, side + v / 2, 4, 0.7, 0.8 - v);
      }
    }
  }
  for (const { u: x, feet } of railPiers(t)) {
    const spread = loopOffset(x - mid);
    if (spread < -0.05) {
      b.box(ink, x, -1.55, spread / 2 - 2, 1.5, 0.81, 1.7 - spread);
      if (feet.length === 1) b.bar('#455e74', [x, -6, 0], [x, -1.7, spread - 1.9], 0.49, 1.2, 8);
    }
    const twin = feet.length === 2;
    const a = twin ? feet[0].v - 0.84 : -2.78,
      z = twin ? feet[1].v + 0.84 : 2.78;
    for (const { v, bottom } of feet) {
      const shaft = -1.8 - bottom;
      const w = twin ? 0.8 : 1.15;
      b.drum(ink, x, bottom + 0.62, v, w * 1.32, 1.25, 0.86, 8);
      b.drum('#b7ceda', x, bottom + shaft / 2, v, w, shaft, 0.83, 8);
      b.drum(amber, x, bottom + 1.2, v, w * 1.04, 0.14, 1, 8);
      for (const side of twin ? [Math.sign(v)] : [-1, 1]) {
        const inner = twin ? v - side * 5 : side * 2.14;
        b.bar('#3b5670', [x, -5.8, v], [x, -1.61, inner], 0.5, 1.35, 8);
        for (const f of [-1, 1]) b.bar(mint, [x + f * 0.54, -5.7, v], [x + f * 0.68, -1.57, inner], 0.055);
      }
    }
    b.box(ink, x, -1.56, (a + z) / 2, 1.5, 0.84, z - a);
    b.box(amber, x, -1.99, (a + z) / 2, 0.28, 0.06, Math.min(11, z - a - 0.4));
  }
  for (const x of [0, t.length]) {
    // Wide cap over the terminal pier supports the overhanging concourse.
    b.box('#637d92', x, -0.8, 4.17, 28, 0.71, 3.7);
    b.box(ink, x, -0.78, 6, 28, 0.55, 0.23);
    b.box(mint, x, -0.52, 6.13, 28, 0.07, 0.08);
    b.box('#354d67', x, -0.114, 4.21, 28, 0.68, 3.77);
    for (const sign of [-1, 1]) {
      b.bar('#4a6173', [x, -1.58, 5.2], [x + sign * 10.6, -0.79, 5.2], 0.32);
      b.box(ink, x + sign * 13.84, 0.65, 0, 0.24, 2, 4.8);
    }
    // Spread the deck load from the platform edge to the track girders.
    for (const dx of [-11, -6, 0, 6, 11]) {
      b.box('#2b465d', x + dx, -1.31, 1.87, 0.64, 0.39, 8.43);
      b.bar('#587289', [x + dx, -1.48, 1.6], [x + dx, -0.93, 5.95], 0.23);
    }
    if (t.name === 'Kochi') {
      const central = x > 0,
        shaft = central ? 11.65 : 6.15;
      const face = shaft + 1.85;
      if (central) b.box(ink, x, -4.05, shaft, 4.2, 15.9, 3.4);
      else {
        // Recess the upper shaft behind the platform doors.
        b.box(ink, x, -6.25, shaft, 4.2, 11.5, 3.4);
        b.box(ink, x, 1.7, shaft + 0.77, 4.2, 4.4, 1.86);
      }
      b.box('#3c667f', x, -4.05, face - 0.12, 3.34, 15.72, 0.1);
      for (let y = -11; y < 3; y += 1.6) b.box('#7091a4', x, y, face - 0.05, 3.36, 0.08, 0.08);
      for (const s of [-1, 1]) {
        b.box(mint, x + s * 1.8, -4.05, face - 0.13, 0.075, 15.65, 0.1);
        if (central) {
          b.box('#315569', x + s * 1.85, 1.76, 8, 0.15, 3.75, 4.4);
          b.box(mint, x + s * 1.95, 2.84, 8, 0.055, 0.08, 4.4);
        }
        b.box('#83a2b1', x + s * 0.62, -10.7, face + 0.03, 1.2, 2.65, 0.1);
      }
      if (central) {
        b.box(ink, x, -0.09, 8, 4, 0.72, 4.4);
        b.box('#1b3348', x, 3.75, 8, 4, 0.34, 4.4);
      }
      b.box(ink, x, 4.02, shaft, 4.4, 0.26, 3.6);
    }
  }
  return b.packed({ [mint]: 1.65, [amber]: 1.2 });
}
// Keep the hanging sign beyond the central passenger windows.
export const platformSignX = 8.5;
export function stationShell(t: Track) {
  const b = new Toys(),
    elevated = t.y > 0;
  const y = floorHeight;
  // A single walking surface. Edge paint never overlaps the bridge parapets.
  b.box('#9aaebb', 0, y - 0.207, 3.81, 26, 0.346, 4.14);
  b.box('#c2d4dc', 0, y - 0.015, 3.72, 25.98, 0.03, 3.82);
  b.box(ink, 0, y - 0.18, platformEdge - 0.015, 26, 0.35, 0.03);
  b.box('#e5eef4', 0, y + 0.009, 1.96, 26, 0.018, 0.42);
  b.box(amber, 0, y + 0.014, 2.23, 26, 0.027, 0.13);
  for (const x of [-4, 4]) {
    for (const side of [-1, 1]) {
      b.box('#075262', x + side * 1.06, y + 0.018, 3.23, 0.09, 0.02, 1.7);
      b.box(amber, x + side * 1.24, y + 0.018, 4.05, 0.42, 0.02, 0.09);
    }
    b.box('#075262', x, y + 0.017, 4.05, 2.15, 0.018, 0.09);
  }
  for (let i = -12; i <= 12; i++) {
    b.box(ink, i, y + 0.024, 1.88, 0.43, 0.016, 0.09);
    b.box('#628390', i, y + 0.005, 3.98, 0.019, 0.01, 3.35);
    if (Math.abs(i) === 4)
      for (let j = 0; j < 3; j++)
        for (const side of [-1, 1])
          b.box('#0a6265', i + side * 0.13, y + 0.017, 2.76 + j * 0.36, 0.34, 0.014, 0.081, -side * 0.57);
  }
  for (const s of [-1, 1]) {
    b.box(ink, s * 12.84, y + 0.58, 3.82, 0.18, 1.16, 4.22);
    b.box(t.color, s * 12.84, y + 1.2, 3.82, 0.22, 0.1, 4.22);
    b.box('#2f4962', s * 7.45, y + 0.47, 5.69, 11.1, 0.94, 0.2);
    b.box(t.color, s * 7.45, y + 0.99, 5.69, 11.1, 0.075, 0.22);
    b.box('#83a1af', s * 7.45, y + 1.22, 5.69, 11.1, 0.06, 0.09);
    for (const i of [2, 5, 8, 11, 12.84]) {
      const x = s * i;
      b.box('#213e53', x, 2.4, 5.46, 0.25, 4.35, 0.26);
      b.box(t.color, x, 2.43, 5.31, 0.046, 3.9, 0.045);
      b.bar('#8faabc', [x, 3.33, 5.45], [x, 4.49, 3.2], 0.145);
      b.box('#36536b', x, 4.44, 1.72, 0.22, 0.21, 8.5);
      b.box('#e3fffe', x, 4.31, 2.95, 0.12, 0.065, 3.96);
      if (elevated) {
        b.box('#193349', x, 2.22, -2.63, 0.2, 4.67, 0.22);
        b.bar('#9ab8cc', [x, 3.5, -2.63], [x, 4.45, -1.45], 0.12);
      }
    }
    const x = s * 7;
    b.box(ink, x, y + 0.2, 4.98, 2.78, 0.38, 0.46);
    for (let i = -1; i <= 1; i++) {
      b.box('#385c7a', x + i, y + 0.5, 4.96, 0.96, 0.16, 0.72);
      b.box('#1c3952', x + i, y + 0.88, 5.22, 0.96, 0.72, 0.12, 0, -0.1);
      b.box(t.color, x + i, y + 1.19, 5.19, 0.92, 0.09, 0.11);
    }
    b.box(ink, s * 10.7, y + 1.16, 5.1, 0.82, 2.32, 0.71);
    b.box('#79dbd7', s * 10.7, y + 1.55, 4.72, 0.62, 0.72, 0.06);
    b.box(amber, s * 10.7, y + 0.94, 4.72, 0.4, 0.05, 0.06);
    // Lift jambs, recessed doors and call buttons.
    b.box('#385369', s * 1.51, 1.91, 5.48, 0.26, 3.35, 0.43);
    b.box('#81a1b4', s * 0.63, 1.42, 5.51, 1.235, 2.29, 0.08);
    b.box('#193f55', s * 0.63, 1.75, 5.45, 0.9, 0.62, 0.045);
    b.box(mint, s * 1.34, 1.42, 5.38, 0.065, 2.28, 0.1);
  }
  b.box(ink, 0, 1.93, 5.61, 3.44, 3.45, 0.17);
  b.box('#08202d', 0, 3.1, 5.28, 3.4, 1, 0.16);
  b.box(mint, 0, 2.58, 5.24, 3.32, 0.055, 0.06);
  b.box(ink, 1.74, 1.41, 5.28, 0.26, 0.5, 0.12);
  b.box(amber, 1.74, 1.41, 5.2, 0.12, 0.12, 0.03);
  // Brushed gold ceiling slats, route lighting and platform screen frames.
  for (let i = 0; i < 9; i++) {
    const z = 1.92 + i * 0.37;
    b.box(i % 2 ? '#a96b41' : '#d69c63', 0, 4.21, z, 25.6, 0.13, 0.14);
  }
  for (const z of [1.77, 5.1]) b.box('#fff5d2', 0, 4.09, z, 25.6, 0.07, 0.1);
  for (const [x, w] of [
    [0, 5.84],
    [-8.9, 7.7],
    [8.9, 7.7],
  ]) {
    b.box(ink, x, 0.46, 1.82, w, 0.38, 0.12);
    b.box('#456077', x, 0.72, 1.82, w, 0.14, 0.1);
    b.box(t.color, x, 0.61, 1.895, w, 0.085, 0.04);
    b.box('#203a4f', x, 1.46, 1.82, w, 0.09, 0.13);
    b.box('#aad0d6', x, 1.52, 1.82, w, 0.035, 0.14);
    for (let i = 0; i <= 4; i++) b.box('#334c62', x + (i / 4 - 0.5) * w, 0.95, 1.82, 0.064, 1.12, 0.12);
    for (const s of [-1, 1]) b.box(ink, x + (s * w) / 2, 0.95, 1.82, 0.13, 1.34, 0.2);
  }
  for (const x of [-4, 4]) {
    for (const s of [-1, 1]) {
      b.box('#ffc864', x + s * 1.16, 0.296, 2.91, 0.086, 0.018, 1.34);
      b.box('#ffc864', x + s * 1.46, 0.296, 3.57, 0.67, 0.018, 0.09);
    }
  }
  b.box(ink, 0, 3.77, -0.64, 3.78, 0.61, 0.14);
  for (const s of [-1, 1]) b.box(ink, s * 1.62, 4.25, -0.64, 0.08, 0.56, 0.08);
  // The board hangs on a solid panel clear of the catenary and wall ribs.
  b.box(ink, platformSignX, 2.86, -2.47, 5.56, 1.67, 0.24);
  b.box(t.color, platformSignX, 2.04, -2.32, 5.58, 0.095, 0.085);
  for (const s of [-1, 1]) b.box('#587585', platformSignX + s * 2.44, 4.15, -2.46, 0.16, 0.77, 0.16);
  if (elevated) {
    b.box(ink, 0, 4.71, 1.62, 28, 0.35, 9.18);
    for (const s of [-1, 1]) {
      b.box(mint, 0, 4.68, 1.62 + s * 4.61, 28, 0.09, 0.05);
      for (let i = -6; i <= 6; i++) b.box('#51748c', i * 2, 4.95, 1.62 + s * 2.18, 1.95, 0.105, 4.26);
      b.box('#b6cbd7', 0, 0.07, s < 0 ? -2.59 : 5.75, 27, 0.55, 0.43);
    }
    if (t.name !== 'Kochi') b.box(ink, 0, 3.23, 5.77, 8.26, 2.43, 0.19);
    b.box(t.color, 0, 2.05, 5.89, 8.26, 0.1, 0.09);
  }
  return b.packed();
}
