import { useEffect, useState } from 'react';
import { world } from '../world/state';
import { phone, scene } from './client';
import { travel } from './travel';
import { habitats, animals, species, activeAt, nearbyHabitat } from './wildlifeData';
import { encounter, inRange, reaction, sightings, distance } from './encounters';
import { pet, near, dogSpot } from './keralaState';
import './wildlife.css';

export function FieldGuide() {
  const [, refresh] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => refresh((n) => n + 1), 500);
    return () => clearInterval(timer);
  }, []);
  const night = world.night > 0.55;
  const here = scene.room ? undefined : nearbyHabitat(world.player.x, world.player.z, 34);
  const nearby = sightings();
  return (
    <div className="wild-guide">
      <div className="wild-heading">
        <small>SPARKZZ ZITY　 /　 {night ? 'NIGHT' : 'DAY'}</small>
        <h2>Wildlife</h2>
        <p>{night ? 'Look for the owl in Emerald Forest.' : 'Watch from a distance or offer a farm animal a snack.'}</p>
      </div>
      {nearby.size > 0 && (
        <section className="es-box">
          <strong>{here?.title || 'Nearby wildlife'}</strong>
          <small>Nearest sighting of each species within 42 m. Treats are free.</small>
          {[...nearby.entries()].map(([k, m]) => {
            const active = activeAt(k, night),
              close = inRange(m),
              busy = !!reaction(m);
            return (
              <div key={k} className="sighting">
                <small>
                  {Math.round(distance(m))} m · {m.activity}
                </small>
                <button
                  disabled={!active || !close || busy}
                  onClick={() => {
                    phone('');
                    encounter(m);
                  }}
                >
                  {species[k][0]} ·{' '}
                  {busy
                    ? 'Enjoying the moment'
                    : !active
                      ? k === 'owl'
                        ? 'Flies at night'
                        : 'Resting'
                      : !close
                        ? 'Approach on foot'
                        : species[k][1]}
                </button>
              </div>
            );
          })}
          {here?.id === 'market' && near(dogSpot) && (
            <button
              onClick={() => {
                phone('');
                pet();
              }}
            >
              Pet Kuttu
            </button>
          )}
          <button onClick={() => phone('Camera')}>Take a wildlife postcard</button>
        </section>
      )}
      <small>GOOD PLACES TO LOOK</small>
      {habitats.map((h) => {
        const kinds = [...new Set(animals.filter((a) => a.site === h.id).map((a) => a.kind))];
        return (
          <button
            key={h.id}
            className="wild-place"
            aria-label={'Visit ' + h.title}
            onClick={() => travel(h.x, h.z, 0, undefined, h.yaw, false, h.pitch)}
          >
            <span>{h.title}　→</span>
            <small>
              {h.area} · Often seen here · {kinds.map((k) => species[k][0]).join(', ')}
            </small>
          </button>
        );
      })}
      <small>Wild animals forage on their own. Observe them without feeding them.</small>
    </div>
  );
}
