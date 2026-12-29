import type { forecast } from './city.mjs';
export const districtAlert: { event: ReturnType<typeof forecast> | null } = { event: null };
export function obstruction(x: number, z: number) {
  const e = districtAlert.event;
  return !!e && Math.abs(x - e.x) < 6 && Math.abs(z - e.z) < 3.5;
}
