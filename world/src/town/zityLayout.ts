import { travel } from './travel';
import { districts, offshore } from './island';
export { districts };
export const destinations=[...districts,...offshore];
export const go = (id: string) => {
  const d = destinations.find((d) => d.id === id);
  if (d) return travel(d.x, d.z, 0, undefined, d.yaw, false, "pitch" in d ? Number(d.pitch) : undefined);
};
