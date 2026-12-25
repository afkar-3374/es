import { travel } from './travel';
import { districts } from './island';
export { districts };
export const go = (id: string) => {
  const d = districts.find((d) => d.id === id);
  if (d) return travel(d.x, d.z, 0, undefined, d.yaw, false, d.pitch);
};
