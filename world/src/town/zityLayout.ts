import { travel } from './travel';
import { districts, offshore, peak, centralWalk } from './island';
export { districts };
export const destinations=[...districts,...offshore,peak];
export const go = (id: string) => {
  const d = id==="central"?centralWalk:destinations.find((d) => d.id === id);
  if (d) return travel(d.x, d.z, 0, undefined, d.yaw, false, "pitch" in d ? Number(d.pitch) : undefined);
};
