import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector3 } from 'three';
import { audit, type Placement } from '../world/graphics';
import { treesByCell } from '../world/roadClub';
import { ground } from './island';
import { world } from '../world/state';

// Survey ground anchors only. Elevated platforms, seated passengers, birds
// and the individual pieces of compound models would give false positives.
const radii = [
  ['Metro gate ', 1.4],
  ['Street café', 0.65],
  ['Resident ', 0.25],
  ['Guide ', 0.25],
  ['Passing traffic', 0.83],
] as const;
export function Placement() {
  const last = useRef(-1);
  useFrame(({ scene, clock }) => {
    if (clock.elapsedTime - last.current < 3) return;
    last.current = clock.elapsedTime;
    const items: Placement[] = [],
      p = new Vector3();
    const include = (x: number, z: number) =>
      Math.abs(x - world.player.x) < 235 && Math.abs(z - world.player.z) < 235;
    for (const trees of treesByCell.values())
      for (const t of trees)
        if (include(t.x, t.z))
          items.push({ ...t, name: 'Tree ' + t.x.toFixed(1) + ',' + t.z.toFixed(1), r: 0.36 });
    scene.traverseVisible((obj) => {
      if (!obj.name) return;
      for (const [prefix, r] of radii)
        if (obj.name.startsWith(prefix)) {
          obj.getWorldPosition(p);
          if (include(p.x, p.z) && p.y > -15)
            items.push({ x: p.x, y: p.y, z: p.z, name: obj.name + ' #' + obj.id, r });
          break;
        }
    });
    scene.userData.placement = { checked: items.length, issues: audit(items, ground) };
  });
  return null;
}
