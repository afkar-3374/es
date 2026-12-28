import { peers } from '../net/net';
import { memo, useEffect, useState } from 'react';
import { world } from '../world/state';
import { typing } from '../player/input';
import { phone, scene } from './client';
import { destinations as districts } from './zityLayout';
import { cone,summitRoad,islands, lakes, roadPath, localRoad, corridors, segments, terrain } from './island';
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
      const offshore = !x && [cone,...islands].some((d) => Math.hypot(px - d.x, pz - d.z) < 190);
      if (!offshore && (lake || terrain(px, pz) >= -1)) low = m;
      else high = m;
    }
    return Math.round(x + low * dx) + ',' + Math.round(z + low * dz);
  }).join(' ');
}
const coast = [outline(0, 0, 2650),outline(cone.x,cone.z,200), ...islands.filter(d=>d.id!=='aurora').map((d) => outline(d.x, d.z, 200)), '1320,1560 1640,1560 1640,1660 1600,1660 1600,1740 1640,1740 1640,1860 1320,1860 1320,1740 1560,1740 1560,1660 1320,1660'];
// Road geometry is fixed. Only the viewBox and markers change as we travel.
const ascent=Array.from({length:181},(_,i)=>{const p=summitRoad(i/180);return p.x+","+p.z}).join(" ");
const RoadLayer = memo(function RoadLayer({small}:{small:boolean}) {
  return <g>
      {coast.map((points, i) => (
        <polygon key={i} points={points} fill="#8cd594" stroke="#ffdc94" strokeWidth={small ? 9 : 35} />
      ))}
      <polyline points={ascent} fill="none" stroke="#96402d" strokeWidth={small?7:12}/>
      {lakes.map(([x, z, rx, rz]) => (
        <ellipse key={x} cx={x} cy={z} rx={rx} ry={rz} fill="#279eb9" />
      ))}
      <polyline
        fill="none"
        stroke="#ffe6ac"
        strokeWidth={small ? 8 : 14}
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
          strokeWidth={small ? 11 : 21}
        />
      ))}
      {corridors.map((c) => (
          <g key={c.name}>
            {[...c.frontage, c.underpass]
              .filter((path) => path.length)
              .map((path, i) => (
                <polyline
                  key={i}
                  points={path.map((p) => p.x + ',' + p.z).join(' ')}
                  fill="none"
                  stroke="#376477"
                  strokeWidth={small ? 4 : 18}
                />
              ))}
            <polyline
              points={[c.point(c.start - 38), c.point(c.length - c.start + 38)].map((p) => p.x + ',' + p.z).join(' ')}
              fill="none"
              stroke="#ffad31"
              strokeWidth={small ? 11 : 21}
            />
            {[c.start - 38, c.length - c.start + 38].map((s) => (
              <circle key={s} cx={c.point(s).x} cy={c.point(s).z} r={small ? 9 : 33} fill="#15505a" stroke="white" strokeWidth={small ? 3 : 11} />
            ))}
          </g>
        ))}
  </g>;
});

export function IslandMap({ small = false, choose }: { small?: boolean; choose?: (id: string) => void }) {
  const p = world.player;
  const radius = world.vehicle?.ridden ? 300 : 175;
  const nav=world.navigation;
  const angle=nav?Math.atan2(nav.z-p.z,nav.x-p.x):0;
  const cue=radius*.68;
  return (
    <svg
      viewBox={small ? [p.x-radius,p.z-radius,2*radius,2*radius].join(' ') : '-2180 -2180 4360 4360'}
      style={{ display: 'block', width: '100%', background: '#279eb9', borderRadius: small ? '50%' : 18 }}
    >
      <RoadLayer small={small}/>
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
          <circle fill={nav?.id===d.id?'#ffad31':'#103b49'} r={small ? radius*.085 : 86} />
          {small && <text fontSize={radius*.11} y={radius*.038} textAnchor="middle">{d.icon}</text>}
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
        [...peers].map(([id, v]) => <circle pointerEvents="none" key={id} cx={v.x} cy={v.z} r={small?radius*.055:48} fill="#8a31c4" stroke="white" strokeWidth={small?2:5} />)}
      {!scene.room && (
        <path
          pointerEvents="none"
          d="M0 -153L105 99L0 52L-105 99Z"
          fill="#ef434c"
          stroke="white"
          strokeWidth="30"
          transform={'translate(' + p.x + ' ' + p.z + ') rotate(' + (-world.heading * 180) / Math.PI + ') scale('+(small?radius/930:1)+')'}
        />
      )}
      {small && nav && <g data-guide={nav.id} transform={'translate('+p.x+' '+p.z+') rotate('+angle*180/Math.PI+')'}>
        <path d={'M'+radius*.2+' 0H'+cue} stroke="#092948" strokeWidth={radius*.055}/>
        <path d={'M'+radius*.2+' 0H'+cue} stroke="#ffe046" strokeWidth={radius*.032}/>
        <path d="M22 0L-11 -15L-5 0L-11 15Z" transform={'translate('+cue+' 0) scale('+radius/145+')'} fill="#ffe046" stroke="#092948" strokeWidth="3"/>
      </g>}
    </svg>
  );
}

export function Minimap() {
  const [, tick] = useState(0);
  useEffect(() => {
    let last = '';
    const timer = setInterval(() => {
      if (document.hidden || scene.phone) return;
      const p=world.player, n=world.navigation;
      const snapshot=[scene.room,Math.round(p.x),Math.round(p.z),Math.round(world.heading*45),
        world.vehicle?.ridden,n?.id,n?.x,n?.z,...Array.from(peers,([id,v])=>[id,Math.round(v.x),Math.round(v.z)])].join('|');
      if(snapshot!==last){last=snapshot;tick(v=>v+1)}
    }, 150);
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
      className="minimap z-radar"
      title="Open Explore · North is up"
    >
      <IslandMap small />
      <span aria-hidden="true">N</span>
    </button>
  );
}
