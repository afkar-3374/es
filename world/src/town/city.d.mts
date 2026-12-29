import atlas from './atlas.json';
export type Place = (typeof atlas)[number];
export const landmark: (id: string) => Place;
export const day: (now: number) => number;
export const windowMs: number, course: number[][];
export function forecast(now: number): {
  outlook: string;
  slot: number;
  kind: string;
  site: Place;
  first: string;
  second: string;
  until: number;
  x: number;
  y: number;
  z: number;
};
export type Portfolio = {
  xp: number;
  rep: number;
  seen: string[];
  clock?: { id: string; at: number };
  show?: number;
};
export type City = {
  slot: number;
  stage: number;
  ready: number;
  clubScore: Record<string, number>;
  publicScore: number;
};
