export type Link = { id: string; a: string; b: string; name: string; color: string; y: number; offset: number };
export type Leg = { id: string; from: string; to: string; depart: number; end: number };
export type Pass = { legs: Leg[]; seat: number; stage: number };
export const links: Link[], lines: [string, string, number, string][], dwell: number, run: number, slot: number;
export function connections(id: string): Link[];
export function other(l: Link, id: string): string;
export function journey(from: string, to: string, now: number, lead?: number): Leg[];
export function trainAt(link: Link, now: number): { fraction: number; reverse: boolean; door: number; t: number };
