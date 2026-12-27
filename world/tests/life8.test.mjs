import test from 'node:test';
import assert from 'node:assert/strict';
import { act, view, empty } from '../server/town.mjs';

function residents() {
  const s = empty();
  const now = 1800000000000;
  const [a, b, c] = ['Maya', 'Anu', 'Jaya'].map((name) =>
    act(
      s,
      '',
      {
        op: 'register',
        name,
        gender: 'private',
        age: 'adult',
        look: 0,
      },
      now,
    ),
  );
  const run = (id, op, data = {}, dt = 0) => act(s, id, { op, ...data }, now + dt);
  run(a, 'friend', { to: b });
  run(b, 'friend', { to: a });
  return { s, a, b, c, run, now };
}
import {safetyView} from '../server/moderation.mjs';
import catalog from '../src/town/catalog.json' with {type:'json'};

test('8.2 keys restrict decorating and a crop can only be watered once',()=>{
 const {s,a,b,c,run}=residents();
 const plot=1;
 run(a,'reserve',{plot});
 run(a,'claim',{plot,title:'Lake',style:'Cottage'});
 s.homes[1].members.push(b);
 const data={plot,slot:'Window',furniture:'Planter'};
 assert.throws(()=>run(c,'roomCorner',data));
 run(b,'roomCorner',data);
 assert.equal(s.homes[1].corners.Window,'Planter');
 run(a,'plant',{plot,crop:catalog.crops[0]});
 const before=s.homes[1].garden.ready;
 run(b,'waterGarden',{plot});
 assert.equal(s.homes[1].garden.ready,before-30000);
 assert.throws(()=>run(a,'waterGarden',{plot}));
});
test('8.3 cart checks pricing and quantities before touching wallet or inventory',()=>{
 const {s,a,run}=residents();
 const p=s.people[a], before=p.coins,mango=p.items.Mango;
 const lines=[{item:'Mango',qty:3},{item:'Fish',qty:1}];
 assert.throws(()=>run(a,'checkout',{lines,total:1}));
 assert.throws(()=>run(a,'checkout',{lines:[lines[0],lines[0]],total:36}));
 assert.equal(p.coins,before);
 run(a,'checkout',{lines,total:27});
 assert.equal(p.coins,before-27);
 assert.equal(p.items.Mango,mango+3);
});
test('8.4 mission pays once per day, awards a weekly pearl and resets after a gap',()=>{
 const {s,a,run}=residents();
 for(const day of [0,1,2,3,4,5,6,8]){
  const t=86400000*day;
  run(a,'play',{kind:'Football',score:5},t);
  assert.throws(()=>run(a,'dailyPrize',{},t));
  run(a,'play',{kind:'Bowling',score:1},t+13000);
  run(a,'dailyPrize',{},t+13001);
  assert.throws(()=>run(a,'dailyPrize',{},t+13002));
  assert.equal(s.people[a].daily.streak,day===8?1:day+1);
 }
 assert.equal(s.people[a].items.Pearl,1);
});
test('8.5 only club members signal readiness, host advances and stale requests fail',()=>{
 const {s,a,b,c,run}=residents();
 run(a,'group',{title:'Trail'});
 const g=s.groups[0],group=g.id;
 run(a,'inviteGroup',{group,to:b});
 run(b,'joinGroup',{group});
 run(a,'clubTrip',{group,site:'central',route:['central','fort','market']});
 const data={group,ready:true,until:g.trip.until};
 assert.throws(()=>run(c,'partyReady',data));
 run(b,'partyReady',data);
 assert.deepEqual(g.trip.ready,[b]);
 assert.throws(()=>run(b,'nextStop',data));
 run(a,'nextStop',data);
 assert.equal(g.trip.site,'fort');
 assert.throws(()=>run(b,'partyReady',data));
});
test('8.6 time trial results keep the highest eligible score',()=>{
 const {s,a,run}=residents();
 run(a,'event',{kind:'Time trial tournament',title:'Race',x:0,z:0,at:'now'});
 for(const [dt,score] of [[1,400],[14000,20],[3600001,500]])run(a,'play',{kind:'Time trial',score},dt);
 assert.equal(s.events[0].scores[a],400);
});
test('8.9 economy totals are only visible to staff',()=>{
 const {s,a,b}=residents(), staff=new Set([a]);
 assert.equal(safetyView(s,b,staff).moderation,undefined);
 assert.equal(safetyView(s,a,staff).moderation.economy.coins,15000);
});
