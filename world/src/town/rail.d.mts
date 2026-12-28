export type Link = { id: string; a: string; b: string; name: string; color: string; y: number; offset: number };
export type Leg = { id: string; from: string; to: string; depart: number; end: number };
export type Pass = { legs: Leg[]; seat: number; stage: number };
export const links: Link[], lines: [string, string, number, string][], dwell: number, run: number, slot: number;
export function connections(id: string): Link[];
export function other(l: Link, id: string): string;
export function journey(from: string, to: string, now: number, lead?: number): Leg[];
export function carFor(link: Link, from: string, depart: number): number;
export function loopOffset(distance: number): number;
export function carPose(
  t: Track,
  now: number,
  car: number,
  along?: number,
  across?: number,
): ReturnType<typeof trainAt> & { turn: number; u: number; v: number };
export function trainAt(
  link: Link,
  now: number,
  car?: number,
): { fraction: number; reverse: boolean; door: number; t: number };

export type Track = Link & { x: number; z: number; c: number; s: number; yaw: number; length: number };
export const tracks: Track[];
export function trackById(id: string): Track;
export function platformAt(p: {
  x: number;
  y: number;
  z: number;
}): { t: Track; id: string; u: number; x: number; z: number } | undefined;
export type Booking = { prepaid?: boolean; stops: string[]; links: string[]; driver: boolean };
export function openAt(link: Link, id: string, now: number): boolean;
export function ticketRoute(ticket: Booking, now: number): Leg[];

export type MetroSite = { id: string; name: string; icon: string; x: number; z: number; yaw: number };
export const stations: MetroSite[];
export function site(id: string): MetroSite;

export const exitWindow: number;
export function boardingStatus(
  track: Link,
  id: string,
  now: number,
): { phase: string; seconds: number; ready: boolean; remaining: number };

export function doorAt(p: { x: number; y: number; z: number }): number;
export function landingAt(p: { x: number; y: number; z: number }): boolean;
