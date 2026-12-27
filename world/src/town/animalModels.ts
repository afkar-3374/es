import { Toys } from './Toys';
import { isBird, aquatic, type Kind } from './wildlifeData';

type Pivot = [number, number, number];
const cream = '#fff1cd',
  dark = '#201d29',
  gold = '#f5ad25',
  brown = '#743e25',
  rust = '#be6935';
const sides = [-1, 1];
function face(h: Toys, width: number, y: number, z: number, r: number) {
  for (const side of sides) {
    h.puff(dark, width * side, y, z, r, r * 1.15, r, true);
    h.puff('#ffffff', width * side, y + r * 0.39, z + r * 0.84, r * 0.33);
  }
}
function grazer(k: Kind, variant: number) {
  const cow = k === 'cow',
    deer = k === 'deer',
    cat = k === 'cat',
    elephant = k === 'elephant';
  const coat = elephant
    ? '#84949b'
    : cow
      ? '#fff5dd'
      : deer
        ? ['#c57234', '#b96638', '#d99250'][variant]
        : cat
          ? ['#e38231', '#9aa1ad', '#ede4ce'][variant]
          : ['#e6c595', '#f8e7cf', '#a57751'][variant];
  const b = new Toys(),
    head = new Toys(),
    foot = new Toys(),
    tail = new Toys();
  const hip = cat ? 0.27 : elephant ? 0.99 : deer ? 0.88 : 0.68;
  const w = cat ? 0.14 : elephant ? 0.7 : cow ? 0.46 : 0.29;
  const length = cat ? 0.37 : elephant ? 1.19 : cow ? 0.98 : 0.71;
  const height = cat ? 0.16 : elephant ? 0.81 : cow ? 0.53 : 0.34;
  const y = hip + height * 0.45;
  const skull = cat ? 0.175 : elephant ? 0.62 : cow ? 0.34 : 0.236;
  const lift = cat ? 0.18 : elephant ? 0.26 : deer ? 0.59 : 0.36;
  const neck = length * 0.86;
  b.puff(coat, 0, y, 0, w, height, length, true);

  if (!elephant) b.puff(cream, 0, y - height * 0.49, 0, w * 0.85, height * 0.56, length * 0.77, true);
  const ink = elephant ? '#687d89' : cow ? [dark, '#91502f', '#444153'][variant] : brown;
  for (const s of sides) {
    if (cow) {
      b.puff(ink, s * 0.345, y + 0.065, -0.23, 0.108, 0.325, 0.346, true);
      b.puff(ink, s * 0.34, y - 0.08, 0.38, 0.08, 0.18, 0.195, true);
      b.puff(ink, s * 0.217, y + 0.32, 0.14, 0.15, 0.15, 0.23);
    }
    if (cat || k === 'goat')
      for (let j = 0; j < 3; j++)
        b.puff(ink, s * w * 0.83, y + 0.055, (j - 1) * length * 0.35, w * 0.23, height * 0.55, 0.032);
    if (deer)
      for (let j = 0; j < 7; j++) {
        const z = (j - 3) * 0.126;
        b.puff(cream, s * w * Math.sqrt(1 - (z / length) ** 2) * 0.94, y + 0.045 + (j % 2) * 0.055, z, 0.034);
      }
  }
  const thick = cat ? 0.042 : elephant ? 0.21 : cow ? 0.106 : 0.069;
  foot.bar(coat, [0, 0, 0], [0, -hip * 0.54, -0.025], thick * 1.29, 0.79, 8);
  foot.bar(
    elephant ? coat : deer ? rust : cream,
    [0, -hip * 0.5, -0.025],
    [0, -hip + 0.05, 0.025],
    thick,
    elephant ? 1 : 0.75,
    8,
  );
  foot.puff(
    elephant ? '#738692' : cat ? cream : dark,
    0,
    -hip + thick * 0.53,
    0.043,
    thick * 1.05,
    thick * 0.69,
    thick * 1.22,
    true,
  );
  head.puff(coat, 0, 0, 0, skull, skull, skull * 0.96, true);
  for (const s of sides) {
    if (elephant) {
      head.puff('#738b97', s * 0.554, -0.02, -0.048, 0.37, 0.523, 0.136, true);
      head.puff('#b38c83', s * 0.56, 0, 0.035, 0.246, 0.386, 0.075, true);
      head.bar(cream, [0.23 * s, -0.27, 0.36], [0.29 * s, -0.355, 0.867], 0.082, 0.14, 8);
    } else if (cat) {
      head.bar(coat, [s * 0.11, 0.09, 0], [s * 0.157, 0.25, 0.018], 0.086, 0.05, 5);
      head.puff('#fa9989', s * 0.112, 0.148, 0.05, 0.035, 0.055, 0.023);
    } else {
      head.puff(coat, s * skull, skull * 0.52, 0, skull * 0.62, skull * 0.28, skull * 0.25, true);
      head.puff('#b97965', s * skull * 1.05, skull * 0.55, skull * 0.18, skull * 0.33, skull * 0.17, skull * 0.11);
      head.bar(ink, [s * skull * 0.49, skull * 0.67, 0], [s * skull * 0.93, skull * 1.51, -0.105], 0.052, 0.12);
      if (deer) {
        head.bar(brown, [s * 0.15, 0.244, -0.051], [s * 0.145, 0.488, -0.099], 0.038, 0.21);
        head.bar(brown, [s * 0.142, 0.38, -0.07], [s * 0.242, 0.459, -0.056], 0.024, 0.2);
      }
    }
  }
  face(head, skull * 0.57, skull * 0.145, skull * 0.76, skull * 0.134);
  if (elephant) {
    // Curved trunk hangs from the rotating head.
    const arc: Pivot[] = [
      [0, -0.12, 0.49],
      [0, -0.53, 0.665],
      [0, -0.92, 0.72],
      [0, -1.17, 0.92],
      [0, -1.081, 1.14],
    ];
    for (let j = 1; j < arc.length; j++) head.bar(coat, arc[j - 1], arc[j], 0.18 - 0.021 * j, 0.9, 9);
  } else {
    head.puff(cow ? '#f7b39c' : cream, 0, -skull * 0.41, skull * 0.81, skull * 0.75, skull * 0.48, skull * 0.63, true);
    head.puff(cat ? '#bd5951' : dark, 0, -skull * 0.29, skull * 1.36, skull * 0.34, skull * 0.2, skull * 0.18, true);
    if (k === 'goat') head.bar(brown, [0, -0.175, 0.164], [0, -0.339, 0.17], 0.058, 0.23);
    if (cow) {
      head.drum('#c8402e', 0, -0.235, -0.17, 0.26, 0.093);
      head.puff(gold, 0, -0.352, 0.096, 0.081);
    }
  }
  const end: Pivot = cat ? [0, 0.38, -0.276] : [0, -hip * 0.72, -0.174];
  tail.bar(coat, [0, 0, 0], end, cat ? 0.046 : 0.035);
  tail.puff(ink, ...end, 0.05, 0.09, 0.059);
  return {
    body: b.packed(),
    head: head.packed(),
    foot: foot.packed(),
    tail: tail.packed(),
    hip,
    w,
    length,
    y,
    lift,
    neck,
    coat,
  };
}

function bird(k: Kind, variant: number) {
  const owl = k === 'owl',
    horn = k === 'hornbill',
    hen = k === 'hen',
    parrot = k === 'parrot',
    gull = k === 'gull';
  const body = new Toys(),
    head = new Toys(),
    wing = new Toys(),
    leg = new Toys();
  const coat = owl
    ? '#855439'
    : horn
      ? '#222439'
      : hen
        ? ['#ce5424', '#8b492d', '#ffecce'][variant]
        : parrot
          ? ['#66cc36', '#57b650', '#85c147'][variant]
          : gull
            ? '#fffdfa'
            : ['#8897ad', '#627289', '#ebe3d4'][variant];
  const tip = parrot ? '#177867' : hen ? '#462944' : owl ? brown : dark;
  const span = horn ? 1 : gull ? 0.86 : owl ? 0.64 : 0.444;
  body.puff(coat, 0, 0, 0, 0.152, 0.175, 0.315, true);
  body.puff(owl || horn || hen ? cream : coat, 0, -0.055, 0.083, 0.129, 0.14, 0.21, true);
  body.bar(tip, [0, 0.02, -0.218], [0, hen ? 0.22 : 0.045, parrot ? -0.675 : -0.47], 0.117, 0.49, 5);
  const size = owl ? 0.183 : 0.126;
  head.puff(coat, 0, 0, 0, size, size, size, true);
  if (owl) for (const s of sides) head.puff(cream, 0.079 * s, 0.013, 0.119, 0.091, 0.1, 0.059, true);
  face(head, owl ? 0.078 : 0.075, 0.018, owl ? 0.169 : 0.093, owl ? 0.047 : 0.022);
  head.bar(parrot ? '#f33924' : gold, [0, -0.013, 0.1], [0, -0.045, horn ? 0.443 : 0.222], horn ? 0.074 : 0.045, 0.14);
  if (horn) head.puff(gold, 0, 0.074, 0.203, 0.066, 0.053, 0.151);
  if (hen) for (let i = 0; i < 3; i++) head.puff('#ec2823', 0, 0.124, i * 0.062 - 0.056, 0.034, 0.064, 0.049);
  if (k === 'pigeon') head.drum('#0b736e', 0, -0.102, 0, 0.106, 0.085);
  // The wing pivots at the shoulder. Its outer feathers fan rearward.
  wing.puff(coat, span * 0.38, 0, 0, span * 0.45, 0.049, 0.154, true);
  for (let i = 0; i < 5; i++)
    wing.bar(
      i > 2 ? tip : coat,
      [span * 0.47, 0, 0.09 - i * 0.042],
      [span * (1 - i * 0.06), -0.039, -0.055 - i * 0.061],
      0.053,
      0.15,
    );
  for (const s of sides) {
    leg.bar(gold, [s * 0.065, -0.081, 0], [s * 0.065, -0.276, 0], 0.014);
    leg.bar(gold, [s * 0.065, -0.275, -0.027], [s * 0.065, -0.275, 0.083], 0.013);
  }
  return { body: body.packed(), head: head.packed(), wing: wing.packed(), leg: leg.packed() };
}

function marine(k: Kind) {
  const body = new Toys(),
    tail = new Toys();
  if (k === 'turtle') {
    body.puff('#41785c', 0, 0, 0, 0.539, 0.251, 0.68, true);
    body.puff('#e3b966', 0, -0.096, 0, 0.543, 0.132, 0.657, true);
    for (let i = 0; i < 6; i++) {
      const t = (i * Math.PI) / 3;
      body.puff('#849f41', Math.sin(t) * 0.274, 0.164, Math.cos(t) * 0.37, 0.177, 0.058, 0.211);
    }
    body.puff('#57834c', 0, 0.09, 0.713, 0.166, 0.154, 0.24, true);
    face(body, 0.115, 0.16, 0.823, 0.031);
    for (const side of sides)
      body.bar('#57834c', [side * 0.23, -0.094, -0.25], [side * 0.46, -0.129, -0.683], 0.125, 0.39);
    tail.puff('#73a464', 0.25, 0, -0.067, 0.372, 0.061, 0.146, true);
  } else {
    const dolphin = k === 'dolphin',
      skin = dolphin ? '#4587ac' : '#ff9229';
    body.puff(skin, 0, 0, 0.19, 0.334, 0.372, 0.997, true);
    body.puff('#d4f5f5', 0, -0.155, 0.29, 0.305, 0.246, 0.786, true);
    body.bar(skin, [0, 0.21, 0], [0, 0.643, -0.215], 0.161, 0.06);
    if (dolphin) body.puff(skin, 0, -0.07, 1.12, 0.136, 0.11, 0.31, true);
    else for (const z of [-0.23, 0.18, 0.61]) body.puff(cream, 0, 0, z, 0.345, 0.387, 0.109, true);
    for (const s of sides) body.bar(skin, [0.22 * s, -0.088, 0.33], [0.684 * s, -0.232, -0.102], 0.129, 0.065);
    face(body, 0.205, 0.078, 0.92, 0.041);
    tail.bar(skin, [0, 0, 0], [0, 0, -0.743], 0.253, 0.28, 10);
    for (const s of sides)
      tail.bar(skin, [0, 0, -0.68], dolphin ? [s * 0.486, 0, -0.93] : [0, s * 0.435, -0.953], 0.125, 0.128);
  }
  return { body: body.packed(), tail: tail.packed() };
}
export function model(kind: Kind, seed: number) {
  const variant = seed % 3;
  if (kind === 'hen' || isBird(kind)) return { type: 'bird' as const, ...bird(kind, variant) };
  if (aquatic(kind)) return { type: 'marine' as const, ...marine(kind) };
  return { type: 'walker' as const, ...grazer(kind, variant) };
}
