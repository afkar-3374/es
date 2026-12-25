import { useMemo, useEffect } from 'react';
import data from './highways.json';
import { tileGround, tileKey, type Tile } from './map';
import { canvasTexture } from './materials';
import { noRaycast } from './merge';

function Board({ label }: { label: string }) {
  const texture = useMemo(
    () =>
      canvasTexture(512, 224, (g) => {
        g.fillStyle = '#056144';
        g.fillRect(0, 0, 512, 224);
        g.strokeStyle = '#fffcdf';
        g.lineWidth = 7;
        g.strokeRect(9, 9, 494, 206);
        g.textAlign = 'center';
        g.fillStyle = '#ffd044';
        g.font = 'bold 50px system-ui';
        g.fillText('NH 66', 256, 74);
        g.fillStyle = 'white';
        g.font = 'bold 70px system-ui';
        g.fillText(label, 256, 166, 458);
      }),
    [label],
  );
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={[0, 4, 0]} raycast={noRaycast}>
      <planeGeometry args={[4.2, 1.84]} />
      <meshBasicMaterial map={texture} />
    </mesh>
  );
}
function Sign({ x, y, z, dx, dz, label }: { x: number; y: number; z: number; dx: number; dz: number; label: string }) {
  return (
    <group position={[x, y, z]} rotation-y={Math.atan2(-dx, -dz)}>
      <mesh position={[0, 1.77, 0]} raycast={noRaycast}>
        <cylinderGeometry args={[0.09, 0.13, 3.65, 8]} />
        <meshStandardMaterial color="#a6aeb5" />
      </mesh>
      <mesh position={[0, 4, -0.08]} raycast={noRaycast}>
        <boxGeometry args={[4.25, 1.88, 0.13]} />
        <meshStandardMaterial color="#56676d" />
      </mesh>
      <Board label={label} />
    </group>
  );
}
export function RoadSigns({ tile }: { tile: Tile }) {
  return (
    <>
      {data.signs.map(([a, b, c, d, label, lift], i) => {
        const dx = Number(c),
          dz = Number(d),
          side = label === 'EXIT' ? 9 : 6;
        const x = Number(a) - dx * 12 + dz * side,
          z = Number(b) - dz * 12 - dx * side;
        if (tileKey(x, z) !== tile.key) return null;
        return (
          <Sign
            key={i}
            x={x}
            z={z}
            y={tileGround(tile, x, z) + Number(lift)}
            dx={dx}
            dz={dz}
            label={label === 'EXIT' ? 'EXIT' : 'ENTRY ↑'}
          />
        );
      })}
      {data.under.map(([p, a, b], i) =>
        [-1, 1].map((s) => {
          const len = Math.hypot(a[0] - b[0], a[1] - b[1]);
          const dx = (s * (b[0] - a[0])) / len,
            dz = (s * (b[1] - a[1])) / len;
          const x = p[0] - dx * 33 + dz * 7,
            z = p[1] - dz * 33 - dx * 7;
          if (tileKey(x, z) !== tile.key) return null;
          return <Sign key={i + '-' + s} x={x} z={z} y={tileGround(tile, x, z)} dx={dx} dz={dz} label="UNDERPASS" />;
        }),
      )}
    </>
  );
}
