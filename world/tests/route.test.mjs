import test from 'node:test';
import assert from 'node:assert/strict';
import {itinerary,visit} from '../src/town/route.mjs';
import places from '../src/town/island.json' with {type:'json'};
test('three distinct stops change at Kerala midnight',()=>{
 const midnight=Date.parse('2026-12-27T00:00:00+05:30');
 const today=itinerary(midnight,places);
 assert.equal(new Set(today.stops).size,3);
 assert.equal(today.day,itinerary(midnight+86399999,places).day);
 assert.notEqual(today.day,itinerary(midnight-1,places).day);
});
test('only the next destination counts and completion is stable',()=>{
 const route=places.slice(0,3);
 let seen=[];
 assert.equal(visit(route,seen,route[1].x,route[1].z),seen);
 for(const place of route)seen=visit(route,seen,place.x,place.z);
 assert.deepEqual(seen,route.map(d=>d.id));
 assert.equal(visit(route,seen,0,0),seen);
});
