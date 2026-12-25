import { peers } from '../net/net';
import { useEffect, useState } from 'react';
import { world } from '../world/state';
import { typing } from '../player/input';
import { phone, scene } from './client';
import { districts } from './zityLayout';
import { islands, lakes, roadPath, localRoad, corridors, segments, terrain } from './island';
function outline(x: number, z: number, r: number) {
  return Array.from({ length: 160 }, (_, i) => {
    const a = (i * Math.PI) / 80,
      dx = Math.sin(a),
      dz = Math.cos(a);
    let low = 0,
      high = r;
    for (let n = 0; n < 12; n++) {
      const m = (high + low) / 2,
        px = x + m * dx,
        pz = z + m * dz;
      const lake = lakes.some(([cx, cz, rx, rz]) => Math.hypot((px - cx) / rx, (pz - cz) / rz) < 1.3);
      const offshore = !x && islands.some((d) => Math.hypot(px - d.x, pz - d.z) < 190);
      if (!offshore && (lake || terrain(px, pz) >= -1)) low = m;
      else high = m;
    }
    return Math.round(x + low * dx) + ',' + Math.round(z + low * dz);
  }).join(' ');
}
const coast = [outline(0, 0, 2650), ...islands.map((d) => outline(d.x, d.z, 200))];
export function IslandMap({ small = false, choose }: { small?: boolean; choose?: (id: string) => void }) {
  const p = world.player;
  return (
    <svg
      viewBox="-2180 -2180 4360 4360"
      style={{ display: 'block', width: '100%', background: '#279eb9', borderRadius: small ? '50%' : 18 }}
    >
      {coast.map((points, i) => (
        <polygon key={i} points={points} fill="#8cd594" stroke="#ffdc94" strokeWidth={small ? 68 : 35} />
      ))}
      {lakes.map(([x, z, rx, rz]) => (
        <ellipse key={x} cx={x} cy={z} rx={rx} ry={rz} fill="#279eb9" />
      ))}
      <polyline
        fill="none"
        stroke="#ffe6ac"
        strokeWidth={14}
        points={localRoad.map((p) => [p.x, p.z].join(',')).join(' ')}
      />
      {segments.map(([a, b]) => (
        <polyline
          fill="none"
          key={a + b}
          points={roadPath(a, b)
            .map((p) => [p.x, p.z].join(','))
            .join(' ')}
          stroke={b === 'electro' ? '#ff6392' : '#fff5d8'}
          strokeWidth={small ? 36 : 21}
        />
      ))}
      {!small &&
        corridors.map((c) => (
          <g key={c.name}>
            {[...c.frontage, c.underpass]
              .filter((path) => path.length)
              .map((path, i) => (
                <polyline
                  key={i}
                  points={path.map((p) => p.x + ',' + p.z).join(' ')}
                  fill="none"
                  stroke="#376477"
                  strokeWidth={18}
                />
              ))}
            <polyline
              points={[c.point(c.start - 38), c.point(c.length - c.start + 38)].map((p) => p.x + ',' + p.z).join(' ')}
              fill="none"
              stroke="#ffad31"
              strokeWidth={21}
            />
            {[c.start - 38, c.length - c.start + 38].map((s) => (
              <circle key={s} cx={c.point(s).x} cy={c.point(s).z} r={33} fill="#15505a" stroke="white" strokeWidth={11} />
            ))}
          </g>
        ))}
      {!small && (
        <g fill="white" fontSize="108" fontWeight="bold">
          <text x="-2020" y="-1830">
            N ↑
          </text>
          <text x="-1960" y="1470">
            500 m
          </text>
          <path d="M-1960 1520h500" stroke="white" strokeWidth="22" />
          <text x="950" y="1500">
            Rainbow Bridge
          </text>
        </g>
      )}
      {districts.map((d) => (
        <g
          key={d.id}
          transform={'translate(' + d.x + ' ' + d.z + ')'}
          style={{ cursor: choose ? 'pointer' : 'auto' }}
          onClick={() => choose?.(d.id)}
        >
          <circle fill="#103b49" r={small ? 76 : 86} />
          {!small && (
            <>
              <text textAnchor="middle" y="44" fontSize="122">
                {d.icon}
              </text>
              <text
                textAnchor="middle"
                y={230}
                fill="white"
                stroke="#113847"
                strokeWidth="34"
                paintOrder="stroke"
                fontWeight="bold"
                fontSize="115"
                textLength={Math.min(530, d.name.length * 62)}
                lengthAdjust="spacingAndGlyphs"
              >
                {d.name}
              </text>
            </>
          )}
        </g>
      ))}
      {!scene.room &&
        [...peers].map(([id, v]) => <circle pointerEvents="none" key={id} cx={v.x} cy={v.z} r="48" fill="#8a31c4" />)}
      {!scene.room && (
        <path
          pointerEvents="none"
          d="M0 -153L105 99L0 52L-105 99Z"
          fill="#ef434c"
          stroke="white"
          strokeWidth="30"
          transform={'translate(' + p.x + ' ' + p.z + ') rotate(' + (-world.heading * 180) / Math.PI + ')'}
        />
      )}
    </svg>
  );
}

export function Minimap() {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 160);
    const key = (e: KeyboardEvent) => {
      if (!typing(e) && !scene.phone && e.code === 'KeyM') phone('Explore');
    };
    window.addEventListener('keydown', key);
    return () => {
      clearInterval(timer);
      window.removeEventListener('keydown', key);
    };
  }, []);
  if (scene.room) return null;
  return (
    <button
      aria-label="Zity map"
      onClick={() => phone('Explore')}
      style={{
        position: 'fixed',
        top: 60,
        right: 12,
        width: 'clamp(88px,11vw,148px)',
        padding: 0,
        border: '3px solid ivory',
        borderRadius: '50%',
        overflow: 'hidden',
        background: '#49b9ce',
        boxShadow: '0 4px 16px #10244355',
        cursor: 'pointer',
        zIndex: 6,
      }}
    >
      <IslandMap small />
    </button>
  );
}
